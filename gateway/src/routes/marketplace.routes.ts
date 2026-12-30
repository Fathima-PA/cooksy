import { Router } from "express";
import { HttpStatus } from "../enums/http-status.enum";
import type { MarketplaceGrpcClient } from "../grpc/marketplace.grpc.client";
import { asyncGrpcRoute, getCallContext } from "../utils/grpc-helper";

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function optionalBool(value: unknown): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

export function createMarketplaceGatewayRouter(client: MarketplaceGrpcClient): Router {
  const router = Router();
  const handle = (fn: Parameters<typeof asyncGrpcRoute>[1]) =>
    asyncGrpcRoute("marketplace-service", fn);

  // Shopkeeper Store Routes (must come before /shops/:id)
  router.post(
    "/shops/me",
    handle(async (req, res) => {
      const result = await client.call<{ shop?: unknown }>(
        "UpsertMyShop",
        req.body,
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Shop profile saved successfully",
        data: result.shop,
      });
    }),
  );

  router.get(
    "/shops/me",
    handle(async (req, res) => {
      const result = await client.call("GetMyShop", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data: result.shop });
    }),
  );

  router.patch(
    "/shops/me",
    handle(async (req, res) => {
      const result = await client.call("UpdateMyShop", req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Shop profile updated",
        data: result.shop,
      });
    }),
  );

  router.get(
    "/shops/me/products",
    handle(async (req, res) => {
      const result = await client.call(
        "ListMyProducts",
        {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 20,
          search: optionalString(req.query.search),
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        data: result.items ?? [],
        pagination: result.pagination,
      });
    }),
  );

  // Public Shop Routes
  router.get(
    "/shops",
    handle(async (req, res) => {
      const result = await client.call(
        "ListPublicShops",
        {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 12,
          category: optionalString(req.query.category),
          search: optionalString(req.query.search),
          onlyOpen: optionalBool(req.query.onlyOpen),
          deliveryAvailable: optionalBool(req.query.deliveryAvailable),
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        data: result.items ?? [],
        pagination: result.pagination,
      });
    }),
  );

  router.get(
    "/shops/:id",
    handle(async (req, res) => {
      const result = await client.call("GetPublicShop", { id: req.params.id }, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data: result.shop });
    }),
  );

  // Admin Shop & Category Routes
  router.get(
    "/admin/shops",
    handle(async (req, res) => {
      const result = await client.call(
        "AdminListShops",
        {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 20,
          status: optionalString(req.query.status),
          search: optionalString(req.query.search),
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        data: result.items ?? [],
        pagination: result.pagination,
      });
    }),
  );

  router.patch(
    "/admin/shops/:id/status",
    handle(async (req, res) => {
      const result = await client.call(
        "AdminUpdateShopStatus",
        {
          shopId: req.params.id,
          status: req.body?.status,
          rejectionReason: req.body?.rejectionReason,
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Shop status updated",
        data: result.shop,
      });
    }),
  );

  router.get(
    "/categories",
    handle(async (req, res) => {
      const result = await client.call("ListCategories", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data: result.items ?? [] });
    }),
  );

  router.post(
    "/admin/categories",
    handle(async (req, res) => {
      const result = await client.call("CreateCategory", req.body, getCallContext(req));
      res.status(HttpStatus.CREATED).json({
        success: true,
        message: "Category created",
        data: result.category,
      });
    }),
  );

  // Product & Variant Routes
  router.post(
    "/products",
    handle(async (req, res) => {
      const result = await client.call("CreateProduct", req.body, getCallContext(req));
      res.status(HttpStatus.CREATED).json({
        success: true,
        message: "Product created",
        data: result.product,
      });
    }),
  );

  router.get(
    "/products",
    handle(async (req, res) => {
      const result = await client.call(
        "SearchProducts",
        {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 12,
          search: optionalString(req.query.search),
          categoryId: optionalString(req.query.categoryId),
          shopId: optionalString(req.query.shopId),
          minPrice: optionalNumber(req.query.minPrice),
          maxPrice: optionalNumber(req.query.maxPrice),
          sortBy: optionalString(req.query.sortBy),
          onlyActive: optionalBool(req.query.onlyActive) ?? true,
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        data: result.items ?? [],
        pagination: result.pagination,
      });
    }),
  );

  router.get(
    "/products/:id",
    handle(async (req, res) => {
      const result = await client.call(
        "GetProductById",
        { id: req.params.id },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({ success: true, data: result.product });
    }),
  );

  router.patch(
    "/products/:id",
    handle(async (req, res) => {
      const result = await client.call(
        "UpdateProduct",
        { ...req.body, id: req.params.id },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Product updated",
        data: result.product,
      });
    }),
  );

  router.delete(
    "/products/:id",
    handle(async (req, res) => {
      const result = await client.call("DeleteProduct", { id: req.params.id }, getCallContext(req));
      res.status(HttpStatus.OK).json(result);
    }),
  );

  router.post(
    "/products/:productId/variants",
    handle(async (req, res) => {
      const result = await client.call(
        "AddProductVariant",
        { ...req.body, productId: req.params.productId },
        getCallContext(req),
      );
      res.status(HttpStatus.CREATED).json({
        success: true,
        message: "Variant added",
        data: result.variant,
      });
    }),
  );

  router.patch(
    "/variants/:id",
    handle(async (req, res) => {
      const result = await client.call(
        "UpdateProductVariant",
        { ...req.body, id: req.params.id },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Variant updated",
        data: result.variant,
      });
    }),
  );

  router.delete(
    "/variants/:id",
    handle(async (req, res) => {
      const result = await client.call(
        "DeleteProductVariant",
        { id: req.params.id },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json(result);
    }),
  );

  return router;
}
