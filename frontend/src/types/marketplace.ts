import type { PaginationMeta } from "./identity";

export type ShopStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ShopDto {
  id: string;
  ownerUserId: string;
  ownerName: string;
  shopName: string;
  category: string;
  phone: string;
  email: string;
  description?: string;
  state: string;
  district: string;
  address: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  operatingHours: string;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  minOrderAmount: number;
  deliveryFee: number;
  logoUrl?: string;
  coverImageUrl?: string;
  licenseDocUrl?: string;
  idDocUrl?: string;
  storefrontImageUrl?: string;
  status: ShopStatus;
  rejectionReason?: string;
  isOpen: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentCategoryId?: string;
}

export interface ProductVariantDto {
  id: string;
  productId: string;
  sku: string;
  name: string;
  unit: string;
  price: number;
  isActive: boolean;
}

export interface ProductDto {
  id: string;
  shopId: string;
  shopName: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  shopIsOpen: boolean;
  variants: ProductVariantDto[];
  createdAt: string;
  updatedAt: string;
}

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

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}
