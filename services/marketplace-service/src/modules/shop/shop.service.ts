import { type Shop, ShopStatus } from "@prisma/client";
import type { ILogger } from "../../config/logger";
import { ForbiddenError, NotFoundError } from "../../errors/app-error";
import type { IShopRepository, PaginatedShopsResult } from "./shop.repository.interface";
import type {
  AdminListShopsInput,
  AdminUpdateShopStatusInput,
  ListPublicShopsInput,
  UpdateShopInput,
  UpsertShopInput,
} from "./shop.schema";

export class ShopService {
  constructor(
    private readonly shopRepository: IShopRepository,
    private readonly logger: ILogger,
  ) {}

  public async upsertMyShop(ownerUserId: string, input: UpsertShopInput): Promise<Shop> {
    const shop = await this.shopRepository.upsertByOwnerUserId(ownerUserId, input);
    this.logger.info("Shop profile saved", {
      shopId: shop.id,
      ownerUserId,
      status: shop.status,
    });
    return shop;
  }

  public async getMyShop(ownerUserId: string): Promise<Shop> {
    const shop = await this.shopRepository.findByOwnerUserId(ownerUserId);
    if (!shop) {
      throw new NotFoundError("You have not registered a shop profile yet");
    }
    return shop;
  }

  public async updateMyShop(ownerUserId: string, input: UpdateShopInput): Promise<Shop> {
    const existing = await this.getMyShop(ownerUserId);
    const updated = await this.shopRepository.updateById(existing.id, input);
    this.logger.info("Shop profile updated", { shopId: updated.id, ownerUserId });
    return updated;
  }

  public async listPublicShops(query: ListPublicShopsInput): Promise<PaginatedShopsResult> {
    return this.shopRepository.findPublicShops(query);
  }

  public async getPublicShop(shopId: string): Promise<Shop> {
    const shop = await this.shopRepository.findById(shopId);
    if (!shop || shop.status !== ShopStatus.APPROVED) {
      throw new NotFoundError("Approved shop not found");
    }
    return shop;
  }

  public async adminListShops(
    query: AdminListShopsInput,
    adminEmail: string,
  ): Promise<PaginatedShopsResult> {
    this.logger.info("Admin listed shops", { adminEmail, status: query.status, page: query.page });
    return this.shopRepository.findAdminShops(query);
  }

  public async adminUpdateShopStatus(
    input: AdminUpdateShopStatusInput,
    adminEmail: string,
  ): Promise<Shop> {
    const existing = await this.shopRepository.findById(input.shopId);
    if (!existing) {
      throw new NotFoundError("Shop not found");
    }

    const nextStatus = input.status === "APPROVED" ? ShopStatus.APPROVED : ShopStatus.REJECTED;
    const updated = await this.shopRepository.updateStatus(
      existing.id,
      nextStatus,
      input.rejectionReason,
    );

    this.logger.info("Admin updated shop approval status", {
      shopId: updated.id,
      status: updated.status,
      adminEmail,
    });
    return updated;
  }

  public async requireApprovedShopForOwner(ownerUserId: string): Promise<Shop> {
    const shop = await this.getMyShop(ownerUserId);
    if (shop.status !== ShopStatus.APPROVED) {
      throw new ForbiddenError(
        `Your shop status is ${shop.status}. Admin approval is required before managing products.`,
      );
    }
    return shop;
  }
}
