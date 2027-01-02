import type { PaginationMeta } from "../types/identity";
import type {
  CartDto,
  CategoryDto,
  InventoryItemDto,
  PaginatedResult,
  ProductDto,
  ProductVariantDto,
  ShopDto,
  WishlistDto,
} from "../types/marketplace";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  import.meta.env.VITE_IDENTITY_API_URL ??
  "http://localhost:4000/api/v1";

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

class MarketplaceApiClient {
  private async request<T>(path: string, options: RequestInit = {}): Promise<ApiEnvelope<T>> {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const payload = (await response.json()) as ApiEnvelope<T>;
    if (!response.ok || !payload.success) {
      const firstDetail = payload.error?.details?.[0]?.message;
      throw new Error(firstDetail ?? payload.error?.message ?? "Request failed");
    }
    return payload;
  }

  private authHeaders(token: string): Record<string, string> {
    return { Authorization: `Bearer ${token}` };
  }

  // ---------- File Upload ----------
  public async uploadFile(
    token: string,
    file: File,
    folder: "products" | "shops" = "products",
  ): Promise<{ url: string; fileName: string }> {
    const formData = new FormData();
    formData.append("folder", folder);
    formData.append("file", file);

    const response = await fetch(`${BASE_URL}/uploads`, {
      method: "POST",
      headers: this.authHeaders(token),
      body: formData,
    });

    const payload = (await response.json()) as ApiEnvelope<{ url: string; fileName: string }>;
    if (!response.ok || !payload.success || !payload.data) {
      throw new Error(payload.error?.message ?? "Upload failed");
    }
    return payload.data;
  }

  // ---------- Shop Management ----------
  public async upsertMyShop(token: string, body: Record<string, unknown>): Promise<ShopDto> {
    const res = await this.request<ShopDto>("/shops/me", {
      method: "POST",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing shop data");
    return res.data;
  }

  public async getMyShop(token: string): Promise<ShopDto | null> {
    try {
      const res = await this.request<ShopDto>("/shops/me", {
        method: "GET",
        headers: this.authHeaders(token),
      });
      return res.data ?? null;
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes("not registered")) {
        return null;
      }
      throw err;
    }
  }

  public async updateMyShop(token: string, body: Record<string, unknown>): Promise<ShopDto> {
    const res = await this.request<ShopDto>("/shops/me", {
      method: "PATCH",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing updated shop data");
    return res.data;
  }

  public async listPublicShops(params: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
  }): Promise<PaginatedResult<ShopDto>> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.category) query.set("category", params.category);
    if (params.search) query.set("search", params.search);

    const res = await this.request<ShopDto[]>(`/shops?${query.toString()}`, { method: "GET" });
    return {
      items: res.data ?? [],
      pagination: res.pagination ?? { page: 1, limit: 12, total: 0, totalPages: 1 },
    };
  }
  public async getPublicShop(shopId: string): Promise<ShopDto> {
    const res = await this.request<ShopDto>(`/shops/${shopId}`, { method: "GET" });
    if (!res.data) throw new Error("Shop not found");
    return res.data;
  }
  public async adminListShops(
    adminToken: string,
    params: { page?: number; limit?: number; status?: string; search?: string },
  ): Promise<PaginatedResult<ShopDto>> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.status) query.set("status", params.status);
    if (params.search) query.set("search", params.search);

    const res = await this.request<ShopDto[]>(`/admin/shops?${query.toString()}`, {
      method: "GET",
      headers: this.authHeaders(adminToken),
    });
    return {
      items: res.data ?? [],
      pagination: res.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  public async adminUpdateShopStatus(
    adminToken: string,
    shopId: string,
    status: "APPROVED" | "REJECTED",
    rejectionReason?: string,
  ): Promise<ShopDto> {
    const res = await this.request<ShopDto>(`/admin/shops/${shopId}/status`, {
      method: "PATCH",
      headers: this.authHeaders(adminToken),
      body: JSON.stringify({ status, rejectionReason }),
    });
    if (!res.data) throw new Error("Missing shop status response");
    return res.data;
  }

  // ---------- Categories & Products ----------
  public async listCategories(): Promise<CategoryDto[]> {
    const res = await this.request<CategoryDto[]>("/categories", { method: "GET" });
    return res.data ?? [];
  }

  public async listMyProducts(
    token: string,
    params: { page?: number; limit?: number; search?: string } = {},
  ): Promise<PaginatedResult<ProductDto>> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.search) query.set("search", params.search);

    const res = await this.request<ProductDto[]>(`/shops/me/products?${query.toString()}`, {
      method: "GET",
      headers: this.authHeaders(token),
    });
    return {
      items: res.data ?? [],
      pagination: res.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  public async createProduct(token: string, body: Record<string, unknown>): Promise<ProductDto> {
    const res = await this.request<ProductDto>("/products", {
      method: "POST",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing created product");
    return res.data;
  }

  public async updateProduct(
    token: string,
    productId: string,
    body: Record<string, unknown>,
  ): Promise<ProductDto> {
    const res = await this.request<ProductDto>(`/products/${productId}`, {
      method: "PATCH",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing updated product");
    return res.data;
  }

  public async deleteProduct(token: string, productId: string): Promise<void> {
    await this.request<null>(`/products/${productId}`, {
      method: "DELETE",
      headers: this.authHeaders(token),
    });
  }

  public async addVariant(
    token: string,
    productId: string,
    body: { sku: string; name: string; unit: string; price: number; isActive?: boolean },
  ): Promise<ProductVariantDto> {
    const res = await this.request<ProductVariantDto>(`/products/${productId}/variants`, {
      method: "POST",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing created variant");
    return res.data;
  }

  public async updateVariant(
    token: string,
    variantId: string,
    body: { sku?: string; name?: string; unit?: string; price?: number; isActive?: boolean },
  ): Promise<ProductVariantDto> {
    const res = await this.request<ProductVariantDto>(`/variants/${variantId}`, {
      method: "PATCH",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing updated variant");
    return res.data;
  }

  public async searchProducts(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    shopId?: string;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: "newest" | "price_asc" | "price_desc";
  }): Promise<PaginatedResult<ProductDto>> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.search) query.set("search", params.search);
    if (params.categoryId) query.set("categoryId", params.categoryId);
    if (params.shopId) query.set("shopId", params.shopId);
    if (params.minPrice !== undefined) query.set("minPrice", String(params.minPrice));
    if (params.maxPrice !== undefined) query.set("maxPrice", String(params.maxPrice));
    if (params.sortBy) query.set("sortBy", params.sortBy);

    const res = await this.request<ProductDto[]>(`/products?${query.toString()}`, {
      method: "GET",
    });

    return {
      items: res.data ?? [],
      pagination: res.pagination ?? { page: 1, limit: 12, total: 0, totalPages: 1 },
    };
  }
  public async getProductById(productId: string): Promise<ProductDto> {
    const res = await this.request<ProductDto>(`/products/${productId}`, { method: "GET" });
    if (!res.data) throw new Error("Product not found");
    return res.data;
  }
  // ---------- Inventory ----------
  public async getShopInventory(token: string): Promise<InventoryItemDto[]> {
    const res = await this.request<InventoryItemDto[]>("/inventory/shop", {
      method: "GET",
      headers: this.authHeaders(token),
    });
    return res.data ?? [];
  }

  public async upsertStock(
    token: string,
    body: {
      productVariantId: string;
      quantityOnHand: number;
      reorderLevel?: number;
      isAvailable?: boolean;
      note?: string;
    },
  ): Promise<InventoryItemDto> {
    const res = await this.request<InventoryItemDto>("/inventory/stock", {
      method: "PUT",
      headers: this.authHeaders(token),
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing stock update response");
    return res.data;
  }

  public async getStockBatch(productVariantIds: string[]): Promise<InventoryItemDto[]> {
    if (productVariantIds.length === 0) return [];
    const res = await this.request<InventoryItemDto[]>("/inventory/variants/batch", {
      method: "POST",
      body: JSON.stringify({ productVariantIds }),
    });
    return res.data ?? [];
  }

  // ---------- Cart & Wishlist ----------
  public async getCart(token: string): Promise<CartDto> {
    const res = await this.request<CartDto>("/cart", {
      method: "GET",
      headers: this.authHeaders(token),
    });
    if (!res.data) throw new Error("Missing cart");
    return res.data;
  }

  public async addToCart(token: string, productVariantId: string, quantity = 1): Promise<CartDto> {
    const res = await this.request<CartDto>("/cart/items", {
      method: "POST",
      headers: this.authHeaders(token),
      body: JSON.stringify({ productVariantId, quantity }),
    });
    if (!res.data) throw new Error("Missing cart");
    return res.data;
  }

  public async updateCartItem(
    token: string,
    productVariantId: string,
    quantity: number,
  ): Promise<CartDto> {
    const res = await this.request<CartDto>(`/cart/items/${productVariantId}`, {
      method: "PATCH",
      headers: this.authHeaders(token),
      body: JSON.stringify({ quantity }),
    });
    if (!res.data) throw new Error("Missing cart");
    return res.data;
  }

  public async removeFromCart(token: string, productVariantId: string): Promise<CartDto> {
    const res = await this.request<CartDto>(`/cart/items/${productVariantId}`, {
      method: "DELETE",
      headers: this.authHeaders(token),
    });
    if (!res.data) throw new Error("Missing cart");
    return res.data;
  }

  public async clearCart(token: string): Promise<CartDto> {
    const res = await this.request<CartDto>("/cart", {
      method: "DELETE",
      headers: this.authHeaders(token),
    });
    if (!res.data) throw new Error("Missing cart");
    return res.data;
  }

  public async getWishlist(token: string): Promise<WishlistDto> {
    const res = await this.request<WishlistDto>("/wishlist", {
      method: "GET",
      headers: this.authHeaders(token),
    });
    if (!res.data) throw new Error("Missing wishlist");
    return res.data;
  }

  public async addToWishlist(token: string, productVariantId: string): Promise<WishlistDto> {
    const res = await this.request<WishlistDto>("/wishlist/items", {
      method: "POST",
      headers: this.authHeaders(token),
      body: JSON.stringify({ productVariantId }),
    });
    if (!res.data) throw new Error("Missing wishlist");
    return res.data;
  }

  public async removeFromWishlist(token: string, productVariantId: string): Promise<WishlistDto> {
    const res = await this.request<WishlistDto>(`/wishlist/items/${productVariantId}`, {
      method: "DELETE",
      headers: this.authHeaders(token),
    });
    if (!res.data) throw new Error("Missing wishlist");
    return res.data;
  }
}

export const marketplaceApi = new MarketplaceApiClient();
