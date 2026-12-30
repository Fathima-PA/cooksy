import type { Wishlist, WishlistItem } from "@prisma/client";

export interface WishlistWithItems extends Wishlist {
  items: WishlistItem[];
}

export interface IWishlistRepository {
  getOrCreateWishlist(userId: string): Promise<WishlistWithItems>;
  findWishlistItem(wishlistId: string, productVariantId: string): Promise<WishlistItem | null>;
  addWishlistItem(wishlistId: string, productVariantId: string): Promise<void>;
  removeWishlistItem(wishlistId: string, productVariantId: string): Promise<void>;
}
