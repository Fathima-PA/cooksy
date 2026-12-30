import type { ILogger } from "../../config/logger";
import { BadRequestError, ConflictError } from "../../errors/app-error";
import type { IInventoryClient } from "../../grpc/inventory.grpc.client";
import type { IMarketplaceClient, VariantLookupDto } from "../../grpc/marketplace.grpc.client";
import type { CartWithItems, ICartRepository } from "./cart.repository.interface";
import {
  type AddToCartInput,
  MAX_CART_ITEM_QUANTITY,
  type UpdateCartItemInput,
} from "./cart.schema";

export interface CartItemDto {
  id: string;
  productVariantId: string;
  productId: string;
  productName: string;
  variantName: string;
  unit: string;
  productImageUrl?: string;
  shopId: string;
  shopName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
  isAvailable: boolean;
}

export interface CartDto {
  id: string;
  userId: string;
  items: CartItemDto[];
  itemCount: number;
  subtotal: number;
  totalAmount: number;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export class CartService {
  constructor(
    private readonly cartRepository: ICartRepository,
    private readonly marketplaceClient: IMarketplaceClient,
    private readonly inventoryClient: IInventoryClient,
    private readonly logger: ILogger,
  ) {}

  public async getCart(userId: string, requestId?: string): Promise<CartDto> {
    const cart = await this.cartRepository.getOrCreateCart(userId);
    return this.hydrateCart(cart, requestId);
  }

  public async addToCart(
    userId: string,
    input: AddToCartInput,
    requestId?: string,
  ): Promise<CartDto> {
    const variant = await this.requireBuyableVariant(input.productVariantId, requestId);
    const cart = await this.cartRepository.getOrCreateCart(userId);
    const existingItem = await this.cartRepository.findCartItem(cart.id, input.productVariantId);

    const nextQuantity = (existingItem?.quantity ?? 0) + input.quantity;
    if (nextQuantity > MAX_CART_ITEM_QUANTITY) {
      throw new BadRequestError(
        `Maximum quantity of ${MAX_CART_ITEM_QUANTITY} allowed per cart item`,
      );
    }

    await this.requireAvailableStock(input.productVariantId, nextQuantity, requestId);
    await this.cartRepository.upsertCartItem(
      cart.id,
      input.productVariantId,
      variant.shopId,
      nextQuantity,
    );

    this.logger.info("Cart item added", {
      userId,
      productVariantId: input.productVariantId,
      quantity: nextQuantity,
    });

    return this.getCart(userId, requestId);
  }

  public async updateCartItem(
    userId: string,
    input: UpdateCartItemInput,
    requestId?: string,
  ): Promise<CartDto> {
    const cart = await this.cartRepository.getOrCreateCart(userId);

    if (input.quantity === 0) {
      await this.cartRepository.removeCartItem(cart.id, input.productVariantId);
      return this.getCart(userId, requestId);
    }

    const variant = await this.requireBuyableVariant(input.productVariantId, requestId);
    await this.requireAvailableStock(input.productVariantId, input.quantity, requestId);
    await this.cartRepository.upsertCartItem(
      cart.id,
      input.productVariantId,
      variant.shopId,
      input.quantity,
    );

    return this.getCart(userId, requestId);
  }

  public async removeFromCart(
    userId: string,
    productVariantId: string,
    requestId?: string,
  ): Promise<CartDto> {
    const cart = await this.cartRepository.getOrCreateCart(userId);
    await this.cartRepository.removeCartItem(cart.id, productVariantId);
    return this.getCart(userId, requestId);
  }

  public async clearCart(userId: string, requestId?: string): Promise<CartDto> {
    const cart = await this.cartRepository.getOrCreateCart(userId);
    await this.cartRepository.clearCart(cart.id);
    return this.getCart(userId, requestId);
  }

  private async requireBuyableVariant(
    variantId: string,
    requestId?: string,
  ): Promise<VariantLookupDto> {
    const variant = await this.marketplaceClient.getVariantById(variantId, requestId);
    if (variant.shopStatus !== "APPROVED") {
      throw new BadRequestError("This shop is not approved for ordering");
    }
    if (!variant.shopIsOpen) {
      throw new BadRequestError("This shop is currently closed");
    }
    if (!variant.productActive || !variant.variantActive) {
      throw new BadRequestError("This product is currently unavailable");
    }
    return variant;
  }

  private async requireAvailableStock(
    variantId: string,
    requestedQty: number,
    requestId?: string,
  ): Promise<void> {
    const stock = await this.inventoryClient.getStockByVariant(variantId, requestId);
    if (!stock.isAvailable || stock.availableStock <= 0) {
      throw new ConflictError("This item is currently out of stock");
    }
    if (requestedQty > stock.availableStock) {
      throw new ConflictError(`Only ${stock.availableStock} unit(s) available in stock`);
    }
  }

  private async hydrateCart(cart: CartWithItems, requestId?: string): Promise<CartDto> {
    if (cart.items.length === 0) {
      return {
        id: cart.id,
        userId: cart.userId,
        items: [],
        itemCount: 0,
        subtotal: 0,
        totalAmount: 0,
      };
    }

    const variantIds = cart.items.map((item) => item.productVariantId);
    const [variantResults, stockResults] = await Promise.all([
      Promise.all(
        variantIds.map(async (id) => {
          try {
            return await this.marketplaceClient.getVariantById(id, requestId);
          } catch {
            return null;
          }
        }),
      ),
      this.inventoryClient.getStockByVariants(variantIds, requestId),
    ]);

    const variantMap = new Map<string, VariantLookupDto>();
    for (const v of variantResults) {
      if (v) variantMap.set(v.variantId, v);
    }
    const stockMap = new Map(stockResults.map((s) => [s.productVariantId, s]));

    let subtotal = 0;
    let itemCount = 0;

    const hydratedItems: CartItemDto[] = cart.items.map((item) => {
      const v = variantMap.get(item.productVariantId);
      const s = stockMap.get(item.productVariantId);
      const unitPrice = v ? v.price : 0;
      const lineTotal = roundCurrency(unitPrice * item.quantity);
      const availableStock = s ? s.availableStock : 0;
      const isAvailable = Boolean(
        v &&
          v.shopStatus === "APPROVED" &&
          v.shopIsOpen &&
          v.productActive &&
          v.variantActive &&
          s?.isAvailable &&
          availableStock >= item.quantity,
      );

      subtotal += lineTotal;
      itemCount += item.quantity;

      return {
        id: item.id,
        productVariantId: item.productVariantId,
        productId: v?.productId ?? "",
        productName: v?.productName ?? "Unavailable Product",
        variantName: v?.variantName ?? "",
        unit: v?.unit ?? "",
        productImageUrl: v?.productImageUrl,
        shopId: v?.shopId ?? item.shopId,
        shopName: v?.shopName ?? "",
        unitPrice,
        quantity: item.quantity,
        lineTotal,
        availableStock,
        isAvailable,
      };
    });

    const finalSubtotal = roundCurrency(subtotal);
    return {
      id: cart.id,
      userId: cart.userId,
      items: hydratedItems,
      itemCount,
      subtotal: finalSubtotal,
      totalAmount: finalSubtotal,
    };
  }
}
