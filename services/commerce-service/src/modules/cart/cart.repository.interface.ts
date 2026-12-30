import type { Cart, CartItem } from "@prisma/client";

export interface CartWithItems extends Cart {
  items: CartItem[];
}

export interface ICartRepository {
  getOrCreateCart(userId: string): Promise<CartWithItems>;
  findCartItem(cartId: string, productVariantId: string): Promise<CartItem | null>;
  upsertCartItem(
    cartId: string,
    productVariantId: string,
    shopId: string,
    quantity: number,
  ): Promise<void>;
  removeCartItem(cartId: string, productVariantId: string): Promise<void>;
  clearCart(cartId: string): Promise<void>;
}
