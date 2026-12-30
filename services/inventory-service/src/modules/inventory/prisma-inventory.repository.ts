import {
  type InventoryItem,
  MovementReason,
  type PrismaClient,
  ReservationStatus,
  type StockMovement,
} from "@prisma/client";
import { ConflictError, NotFoundError } from "../../errors/app-error";
import type {
  AdjustInventoryData,
  IInventoryRepository,
  ReserveItemData,
  UpsertInventoryData,
} from "./inventory.repository.interface";

export class PrismaInventoryRepository implements IInventoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findByVariantId(productVariantId: string): Promise<InventoryItem | null> {
    return this.prisma.inventoryItem.findUnique({ where: { productVariantId } });
  }

  public async findByVariantIds(productVariantIds: string[]): Promise<InventoryItem[]> {
    if (productVariantIds.length === 0) return [];
    return this.prisma.inventoryItem.findMany({
      where: { productVariantId: { in: productVariantIds } },
    });
  }

  public async findByShopId(shopId: string): Promise<InventoryItem[]> {
    return this.prisma.inventoryItem.findMany({
      where: { shopId },
      orderBy: { updatedAt: "desc" },
    });
  }

  public async findMovements(inventoryItemId: string, limit: number): Promise<StockMovement[]> {
    return this.prisma.stockMovement.findMany({
      where: { inventoryItemId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  public async upsertStockAndRecordMovement(data: UpsertInventoryData): Promise<InventoryItem> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.inventoryItem.findUnique({
        where: { productVariantId: data.productVariantId },
      });

      if (existing && data.quantityOnHand < existing.quantityReserved) {
        throw new ConflictError(
          `Cannot set stock below currently reserved quantity (${existing.quantityReserved})`,
        );
      }

      const item = await tx.inventoryItem.upsert({
        where: { productVariantId: data.productVariantId },
        update: {
          quantityOnHand: data.quantityOnHand,
          reorderLevel: data.reorderLevel,
          isAvailable: data.isAvailable,
        },
        create: {
          productVariantId: data.productVariantId,
          shopId: data.shopId,
          quantityOnHand: data.quantityOnHand,
          reorderLevel: data.reorderLevel,
          isAvailable: data.isAvailable,
        },
      });

      const delta = existing ? data.quantityOnHand - existing.quantityOnHand : data.quantityOnHand;
      if (!existing || delta !== 0) {
        await tx.stockMovement.create({
          data: {
            inventoryItemId: item.id,
            changeQuantity: delta,
            reason: existing ? MovementReason.ADJUSTMENT : MovementReason.INITIAL,
            note: data.note ?? (existing ? "Stock updated by shopkeeper" : "Initial stock setup"),
          },
        });
      }

      return item;
    });
  }

  public async adjustStockAndRecordMovement(data: AdjustInventoryData): Promise<InventoryItem> {
    return this.prisma.$transaction(async (tx) => {
      if (data.changeQuantity < 0) {
        const needed = Math.abs(data.changeQuantity);
        const affected = await tx.$executeRaw`
          UPDATE inventory_items
          SET quantity_on_hand = quantity_on_hand + ${data.changeQuantity},
              updated_at = NOW()
          WHERE id = ${data.inventoryItemId}::uuid
            AND (quantity_on_hand - quantity_reserved) >= ${needed}
        `;
        if (affected === 0) {
          throw new ConflictError("Insufficient unreserved stock to decrease quantity");
        }
      } else {
        await tx.inventoryItem.update({
          where: { id: data.inventoryItemId },
          data: { quantityOnHand: { increment: data.changeQuantity } },
        });
      }

      await tx.stockMovement.create({
        data: {
          inventoryItemId: data.inventoryItemId,
          changeQuantity: data.changeQuantity,
          reason: data.reason,
          note: data.note,
        },
      });

      const updated = await tx.inventoryItem.findUnique({ where: { id: data.inventoryItemId } });
      if (!updated) throw new NotFoundError("Inventory item not found");
      return updated;
    });
  }

  public async reserveStockAtomically(orderId: string, items: ReserveItemData[]): Promise<void> {
    // Sort by variant ID to prevent concurrent transaction deadlocks
    const sorted = [...items].sort((a, b) => a.productVariantId.localeCompare(b.productVariantId));

    await this.prisma.$transaction(async (tx) => {
      for (const reqItem of sorted) {
        const inv = await tx.inventoryItem.findUnique({
          where: { productVariantId: reqItem.productVariantId },
        });
        if (!inv) {
          throw new NotFoundError(
            `Inventory not configured for variant ${reqItem.productVariantId}`,
          );
        }

        const existingRes = await tx.stockReservation.findUnique({
          where: {
            inventoryItemId_orderId: { inventoryItemId: inv.id, orderId },
          },
        });
        if (existingRes) {
          continue; // Idempotent retry
        }

        const affected = await tx.$executeRaw`
          UPDATE inventory_items
          SET quantity_reserved = quantity_reserved + ${reqItem.quantity},
              updated_at = NOW()
          WHERE id = ${inv.id}::uuid
            AND is_available = true
            AND (quantity_on_hand - quantity_reserved) >= ${reqItem.quantity}
        `;
        if (affected === 0) {
          throw new ConflictError("Insufficient stock or product is currently unavailable");
        }

        await tx.stockReservation.create({
          data: {
            inventoryItemId: inv.id,
            orderId,
            quantity: reqItem.quantity,
            status: ReservationStatus.RESERVED,
          },
        });

        await tx.stockMovement.create({
          data: {
            inventoryItemId: inv.id,
            changeQuantity: -reqItem.quantity,
            reason: MovementReason.RESERVE,
            referenceId: orderId,
            note: "Reserved for order checkout",
          },
        });
      }
    });
  }

  public async releaseOrderReservation(orderId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const reservations = await tx.stockReservation.findMany({
        where: { orderId, status: ReservationStatus.RESERVED },
      });

      for (const res of reservations) {
        await tx.inventoryItem.update({
          where: { id: res.inventoryItemId },
          data: { quantityReserved: { decrement: res.quantity } },
        });

        await tx.stockReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.RELEASED },
        });

        await tx.stockMovement.create({
          data: {
            inventoryItemId: res.inventoryItemId,
            changeQuantity: res.quantity,
            reason: MovementReason.RELEASE,
            referenceId: orderId,
            note: "Reservation released",
          },
        });
      }
    });
  }

  public async commitOrderReservation(orderId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const reservations = await tx.stockReservation.findMany({
        where: { orderId, status: ReservationStatus.RESERVED },
      });

      for (const res of reservations) {
        await tx.inventoryItem.update({
          where: { id: res.inventoryItemId },
          data: {
            quantityOnHand: { decrement: res.quantity },
            quantityReserved: { decrement: res.quantity },
          },
        });

        await tx.stockReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.COMMITTED },
        });

        await tx.stockMovement.create({
          data: {
            inventoryItemId: res.inventoryItemId,
            changeQuantity: -res.quantity,
            reason: MovementReason.ORDER_COMMIT,
            referenceId: orderId,
            note: "Order confirmed",
          },
        });
      }
    });
  }
}
