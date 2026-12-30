import type { Shop, ShopStatus } from "@prisma/client";
import type {
  AdminListShopsInput,
  ListPublicShopsInput,
  UpdateShopInput,
  UpsertShopInput,
} from "./shop.schema";

export interface PaginatedShopsResult {
  items: Shop[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IShopRepository {
  findByOwnerUserId(ownerUserId: string): Promise<Shop | null>;
  findById(shopId: string): Promise<Shop | null>;
  upsertByOwnerUserId(ownerUserId: string, data: UpsertShopInput): Promise<Shop>;
  updateById(shopId: string, data: UpdateShopInput): Promise<Shop>;
  updateStatus(shopId: string, status: ShopStatus, rejectionReason?: string): Promise<Shop>;
  findPublicShops(query: ListPublicShopsInput): Promise<PaginatedShopsResult>;
  findAdminShops(query: AdminListShopsInput): Promise<PaginatedShopsResult>;
}
