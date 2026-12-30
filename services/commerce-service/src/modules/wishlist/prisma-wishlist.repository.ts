import type { PrismaClient, WishlistItem } from "@prisma/client";
import type { IWishlistRepository, WishlistWithItems } from "./wishlist.repository.interface";

export class PrismaWishlistRepository implements IWishlistRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getOrCreateWishlist(userId: string): Promise<WishlistWithItems> {
    return this.prisma.wishlist.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: { items: { orderBy: { createdAt: "desc" } } },
    });
  }

  public async findWishlistItem(
    wishlistId: string,
    productVariantId: string,
  ): Promise<WishlistItem | null> {
    return this.prisma.wishlistItem.findUnique({
      where: {
        wishlistId_productVariantId: { wishlistId, productVariantId },
      },
    });
  }

  public async addWishlistItem(wishlistId: string, productVariantId: string): Promise<void> {
    await this.prisma.wishlistItem.create({
      data: { wishlistId, productVariantId },
    });
  }

  public async removeWishlistItem(wishlistId: string, productVariantId: string): Promise<void> {
    await this.prisma.wishlistItem.deleteMany({
      where: { wishlistId, productVariantId },
    });
  }
}
