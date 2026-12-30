import { type Prisma, type PrismaClient, type Shop, ShopStatus } from "@prisma/client";
import type { IShopRepository, PaginatedShopsResult } from "./shop.repository.interface";
import type {
  AdminListShopsInput,
  ListPublicShopsInput,
  UpdateShopInput,
  UpsertShopInput,
} from "./shop.schema";

export class PrismaShopRepository implements IShopRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findByOwnerUserId(ownerUserId: string): Promise<Shop | null> {
    return this.prisma.shop.findUnique({ where: { ownerUserId } });
  }

  public async findById(shopId: string): Promise<Shop | null> {
    return this.prisma.shop.findUnique({ where: { id: shopId } });
  }

  public async upsertByOwnerUserId(ownerUserId: string, data: UpsertShopInput): Promise<Shop> {
    return this.prisma.shop.upsert({
      where: { ownerUserId },
      update: {
        ownerName: data.ownerName,
        shopName: data.shopName,
        category: data.category,
        phone: data.phone,
        email: data.email,
        description: data.description,
        state: data.state,
        district: data.district,
        address: data.address,
        pincode: data.pincode,
        latitude: data.latitude,
        longitude: data.longitude,
        operatingHours: data.operatingHours,
        deliveryAvailable: data.deliveryAvailable,
        pickupAvailable: data.pickupAvailable,
        minOrderAmount: data.minOrderAmount,
        deliveryFee: data.deliveryFee,
        ...(data.logoUrl ? { logoUrl: data.logoUrl } : {}),
        ...(data.coverImageUrl ? { coverImageUrl: data.coverImageUrl } : {}),
        ...(data.licenseDocUrl ? { licenseDocUrl: data.licenseDocUrl } : {}),
        ...(data.idDocUrl ? { idDocUrl: data.idDocUrl } : {}),
        ...(data.storefrontImageUrl ? { storefrontImageUrl: data.storefrontImageUrl } : {}),
      },
      create: {
        ownerUserId,
        ownerName: data.ownerName,
        shopName: data.shopName,
        category: data.category,
        phone: data.phone,
        email: data.email,
        description: data.description,
        state: data.state,
        district: data.district,
        address: data.address,
        pincode: data.pincode,
        latitude: data.latitude,
        longitude: data.longitude,
        operatingHours: data.operatingHours,
        deliveryAvailable: data.deliveryAvailable,
        pickupAvailable: data.pickupAvailable,
        minOrderAmount: data.minOrderAmount,
        deliveryFee: data.deliveryFee,
        logoUrl: data.logoUrl,
        coverImageUrl: data.coverImageUrl,
        licenseDocUrl: data.licenseDocUrl,
        idDocUrl: data.idDocUrl,
        storefrontImageUrl: data.storefrontImageUrl,
      },
    });
  }

  public async updateById(shopId: string, data: UpdateShopInput): Promise<Shop> {
    return this.prisma.shop.update({
      where: { id: shopId },
      data,
    });
  }

  public async updateStatus(
    shopId: string,
    status: ShopStatus,
    rejectionReason?: string,
  ): Promise<Shop> {
    return this.prisma.shop.update({
      where: { id: shopId },
      data: {
        status,
        rejectionReason:
          status === ShopStatus.REJECTED ? (rejectionReason ?? "Rejected by admin") : null,
      },
    });
  }

  public async findPublicShops(query: ListPublicShopsInput): Promise<PaginatedShopsResult> {
    const where: Prisma.ShopWhereInput = {
      status: ShopStatus.APPROVED,
      ...(query.category ? { category: query.category } : {}),
      ...(query.onlyOpen ? { isOpen: true } : {}),
      ...(query.deliveryAvailable ? { deliveryAvailable: true } : {}),
      ...(query.search
        ? {
            OR: [
              { shopName: { contains: query.search, mode: "insensitive" } },
              { district: { contains: query.search, mode: "insensitive" } },
              { address: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return this.paginateShops(where, query.page, query.limit);
  }

  public async findAdminShops(query: AdminListShopsInput): Promise<PaginatedShopsResult> {
    const where: Prisma.ShopWhereInput = {
      ...(query.status ? { status: query.status as ShopStatus } : {}),
      ...(query.search
        ? {
            OR: [
              { shopName: { contains: query.search, mode: "insensitive" } },
              { ownerName: { contains: query.search, mode: "insensitive" } },
              { email: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return this.paginateShops(where, query.page, query.limit);
  }

  private async paginateShops(
    where: Prisma.ShopWhereInput,
    page: number,
    limit: number,
  ): Promise<PaginatedShopsResult> {
    const skip = (page - 1) * limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.shop.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.shop.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
