import type { CartItem, PrismaClient } from "@prisma/client";
import type { CartWithItems, ICartRepository } from "./cart.repository.interface";

export class PrismaCartRepository implements ICartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getOrCreateCart(userId: string): Promise<CartWithItems> {
    return this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: { items: { orderBy: { createdAt: "asc" } } },
    });
  }

  public async findCartItem(cartId: string, productVariantId: string): Promise<CartItem | null> {
    return this.prisma.cartItem.findUnique({
      where: {
        cartId_productVariantId: { cartId, productVariantId },
      },
    });
  }

  public async upsertCartItem(
    cartId: string,
    productVariantId: string,
    shopId: string,
    quantity: number,
  ): Promise<void> {
    await this.prisma.cartItem.upsert({
      where: {
        cartId_productVariantId: { cartId, productVariantId },
      },
      update: { quantity, shopId },
      create: { cartId, productVariantId, shopId, quantity },
    });
  }

  public async removeCartItem(cartId: string, productVariantId: string): Promise<void> {
    await this.prisma.cartItem.deleteMany({
      where: { cartId, productVariantId },
    });
  }

  public async clearCart(cartId: string): Promise<void> {
    await this.prisma.cartItem.deleteMany({ where: { cartId } });
  }
}
