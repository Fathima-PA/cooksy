import type { ILogger } from "../../config/logger";
import { ConflictError } from "../../errors/app-error";
import type { IInventoryClient } from "../../grpc/inventory.grpc.client";
import type { IMarketplaceClient, VariantLookupDto } from "../../grpc/marketplace.grpc.client";
import type { IWishlistRepository, WishlistWithItems } from "./wishlist.repository.interface";

export interface WishlistItemDto {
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
  availableStock: number;
  isAvailable: boolean;
  createdAt: string;
}

export interface WishlistDto {
  id: string;
  userId: string;
  items: WishlistItemDto[];
}

export class WishlistService {
  constructor(
    private readonly wishlistRepository: IWishlistRepository,
    private readonly marketplaceClient: IMarketplaceClient,
    private readonly inventoryClient: IInventoryClient,
    private readonly logger: ILogger,
  ) {}

  public async getWishlist(userId: string, requestId?: string): Promise<WishlistDto> {
    const wishlist = await this.wishlistRepository.getOrCreateWishlist(userId);
    return this.hydrateWishlist(wishlist, requestId);
  }

  public async addToWishlist(
    userId: string,
    productVariantId: string,
    requestId?: string,
  ): Promise<WishlistDto> {
    await this.marketplaceClient.getVariantById(productVariantId, requestId);

    const wishlist = await this.wishlistRepository.getOrCreateWishlist(userId);
    const existing = await this.wishlistRepository.findWishlistItem(wishlist.id, productVariantId);
    if (existing) {
      throw new ConflictError("This product is already saved in your wishlist");
    }

    await this.wishlistRepository.addWishlistItem(wishlist.id, productVariantId);
    this.logger.info("Item added to wishlist", { userId, productVariantId });
    return this.getWishlist(userId, requestId);
  }

  public async removeFromWishlist(
    userId: string,
    productVariantId: string,
    requestId?: string,
  ): Promise<WishlistDto> {
    const wishlist = await this.wishlistRepository.getOrCreateWishlist(userId);
    await this.wishlistRepository.removeWishlistItem(wishlist.id, productVariantId);
    return this.getWishlist(userId, requestId);
  }

  private async hydrateWishlist(
    wishlist: WishlistWithItems,
    requestId?: string,
  ): Promise<WishlistDto> {
    if (wishlist.items.length === 0) {
      return { id: wishlist.id, userId: wishlist.userId, items: [] };
    }

    const variantIds = wishlist.items.map((item) => item.productVariantId);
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

    const items: WishlistItemDto[] = wishlist.items.map((item) => {
      const v = variantMap.get(item.productVariantId);
      const s = stockMap.get(item.productVariantId);
      const availableStock = s ? s.availableStock : 0;
      const isAvailable = Boolean(
        v &&
          v.shopStatus === "APPROVED" &&
          v.productActive &&
          v.variantActive &&
          s?.isAvailable &&
          availableStock > 0,
      );

      return {
        id: item.id,
        productVariantId: item.productVariantId,
        productId: v?.productId ?? "",
        productName: v?.productName ?? "Unavailable Product",
        variantName: v?.variantName ?? "",
        unit: v?.unit ?? "",
        productImageUrl: v?.productImageUrl,
        shopId: v?.shopId ?? "",
        shopName: v?.shopName ?? "",
        unitPrice: v ? v.price : 0,
        availableStock,
        isAvailable,
        createdAt: item.createdAt.toISOString(),
      };
    });

    return { id: wishlist.id, userId: wishlist.userId, items };
  }
}
