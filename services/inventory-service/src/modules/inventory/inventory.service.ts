import { type InventoryItem, MovementReason, type StockMovement } from "@prisma/client";
import type { ILogger } from "../../config/logger";
import { ForbiddenError, NotFoundError } from "../../errors/app-error";
import type { IMarketplaceClient } from "../../grpc/marketplace.grpc.client";
import type { IInventoryRepository } from "./inventory.repository.interface";
import type {
  AdjustStockInput,
  GetMovementsInput,
  ReserveStockInput,
  UpsertStockInput,
} from "./inventory.schema";

export interface InventoryItemDto {
  id: string;
  productVariantId: string;
  shopId: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableStock: number;
  reorderLevel: number;
  isAvailable: boolean;
  isLowStock: boolean;
  updatedAt: string;
}

export class InventoryService {
  constructor(
    private readonly inventoryRepository: IInventoryRepository,
    private readonly marketplaceClient: IMarketplaceClient,
    private readonly logger: ILogger,
  ) {}

  public async upsertStock(
    authHeader: string,
    input: UpsertStockInput,
    requestId?: string,
  ): Promise<InventoryItemDto> {
    const shop = await this.requireApprovedOwnedShop(authHeader, requestId);
    const variant = await this.marketplaceClient.getVariantById(input.productVariantId, requestId);

    if (variant.shopId !== shop.id) {
      throw new ForbiddenError("You can only manage stock for variants belonging to your own shop");
    }

    const saved = await this.inventoryRepository.upsertStockAndRecordMovement({
      productVariantId: input.productVariantId,
      shopId: shop.id,
      quantityOnHand: input.quantityOnHand,
      reorderLevel: input.reorderLevel,
      isAvailable: input.isAvailable,
      note: input.note,
    });

    this.logger.info("Inventory upserted", {
      variantId: input.productVariantId,
      shopId: shop.id,
      quantityOnHand: saved.quantityOnHand,
    });
    return this.toDto(saved);
  }

  public async adjustStock(
    authHeader: string,
    input: AdjustStockInput,
    requestId?: string,
  ): Promise<InventoryItemDto> {
    const shop = await this.requireApprovedOwnedShop(authHeader, requestId);
    const existing = await this.inventoryRepository.findByVariantId(input.productVariantId);

    if (!existing) {
      throw new NotFoundError(
        "Inventory record not found for this variant. Set initial stock first.",
      );
    }
    if (existing.shopId !== shop.id) {
      throw new ForbiddenError("You can only adjust stock for your own shop");
    }

    const reason = input.reason === "RESTOCK" ? MovementReason.RESTOCK : MovementReason.ADJUSTMENT;

    const updated = await this.inventoryRepository.adjustStockAndRecordMovement({
      inventoryItemId: existing.id,
      changeQuantity: input.changeQuantity,
      reason,
      note: input.note,
    });

    return this.toDto(updated);
  }

  public async getShopInventory(
    authHeader: string,
    requestId?: string,
  ): Promise<InventoryItemDto[]> {
    const shop = await this.marketplaceClient.getMyShop(authHeader, requestId);
    const items = await this.inventoryRepository.findByShopId(shop.id);
    return items.map((item) => this.toDto(item));
  }

  public async getStockMovements(
    authHeader: string,
    input: GetMovementsInput,
    requestId?: string,
  ): Promise<StockMovement[]> {
    const shop = await this.marketplaceClient.getMyShop(authHeader, requestId);
    const existing = await this.inventoryRepository.findByVariantId(input.productVariantId);
    if (!existing) {
      throw new NotFoundError("Inventory record not found");
    }
    if (existing.shopId !== shop.id) {
      throw new ForbiddenError("You can only view stock movements for your own shop");
    }
    return this.inventoryRepository.findMovements(existing.id, input.limit);
  }

  public async getStockByVariant(productVariantId: string): Promise<InventoryItemDto> {
    const item = await this.inventoryRepository.findByVariantId(productVariantId);
    if (!item) {
      return this.emptyStockDto(productVariantId);
    }
    return this.toDto(item);
  }

  public async getStockByVariants(productVariantIds: string[]): Promise<InventoryItemDto[]> {
    const found = await this.inventoryRepository.findByVariantIds(productVariantIds);
    const map = new Map(found.map((item) => [item.productVariantId, this.toDto(item)]));
    return productVariantIds.map((id) => map.get(id) ?? this.emptyStockDto(id));
  }

  public async reserveStock(input: ReserveStockInput): Promise<void> {
    await this.inventoryRepository.reserveStockAtomically(input.orderId, input.items);
    this.logger.info("Stock reserved for order", { orderId: input.orderId });
  }

  public async releaseReservation(orderId: string): Promise<void> {
    await this.inventoryRepository.releaseOrderReservation(orderId);
    this.logger.info("Stock reservation released", { orderId });
  }

  public async commitReservation(orderId: string): Promise<void> {
    await this.inventoryRepository.commitOrderReservation(orderId);
    this.logger.info("Stock reservation committed", { orderId });
  }

  private async requireApprovedOwnedShop(authHeader: string, requestId?: string) {
    const shop = await this.marketplaceClient.getMyShop(authHeader, requestId);
    if (shop.status !== "APPROVED") {
      throw new ForbiddenError(`Shop status is ${shop.status}. Admin approval is required first.`);
    }
    return shop;
  }

  private toDto(item: InventoryItem): InventoryItemDto {
    const rawAvailable = Math.max(0, item.quantityOnHand - item.quantityReserved);
    const availableStock = item.isAvailable ? rawAvailable : 0;
    return {
      id: item.id,
      productVariantId: item.productVariantId,
      shopId: item.shopId,
      quantityOnHand: item.quantityOnHand,
      quantityReserved: item.quantityReserved,
      availableStock,
      reorderLevel: item.reorderLevel,
      isAvailable: item.isAvailable,
      isLowStock: availableStock <= item.reorderLevel,
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private emptyStockDto(productVariantId: string): InventoryItemDto {
    return {
      id: "",
      productVariantId,
      shopId: "",
      quantityOnHand: 0,
      quantityReserved: 0,
      availableStock: 0,
      reorderLevel: 5,
      isAvailable: false,
      isLowStock: true,
      updatedAt: new Date(0).toISOString(),
    };
  }
}
