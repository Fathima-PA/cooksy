import type { InventoryItem, MovementReason, StockMovement } from "@prisma/client";

export interface UpsertInventoryData {
  productVariantId: string;
  shopId: string;
  quantityOnHand: number;
  reorderLevel: number;
  isAvailable: boolean;
  note?: string;
}

export interface AdjustInventoryData {
  inventoryItemId: string;
  changeQuantity: number;
  reason: MovementReason;
  note?: string;
}

export interface ReserveItemData {
  productVariantId: string;
  quantity: number;
}

export interface IInventoryRepository {
  findByVariantId(productVariantId: string): Promise<InventoryItem | null>;
  findByVariantIds(productVariantIds: string[]): Promise<InventoryItem[]>;
  findByShopId(shopId: string): Promise<InventoryItem[]>;
  findMovements(inventoryItemId: string, limit: number): Promise<StockMovement[]>;
  upsertStockAndRecordMovement(data: UpsertInventoryData): Promise<InventoryItem>;
  adjustStockAndRecordMovement(data: AdjustInventoryData): Promise<InventoryItem>;
  reserveStockAtomically(orderId: string, items: ReserveItemData[]): Promise<void>;
  releaseOrderReservation(orderId: string): Promise<void>;
  commitOrderReservation(orderId: string): Promise<void>;
}
