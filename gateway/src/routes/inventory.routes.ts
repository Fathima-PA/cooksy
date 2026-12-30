import { Router } from "express";
import { HttpStatus } from "../enums/http-status.enum";
import type { InventoryGrpcClient } from "../grpc/inventory.grpc.client";
import { asyncGrpcRoute, getCallContext } from "../utils/grpc-helper";

export function createInventoryGatewayRouter(client: InventoryGrpcClient): Router {
  const router = Router();
  const handle = (fn: Parameters<typeof asyncGrpcRoute>[1]) =>
    asyncGrpcRoute("inventory-service", fn);

  router.put(
    "/stock",
    handle(async (req, res) => {
      const result = await client.call("UpsertStock", req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Inventory stock updated",
        data: result.item,
      });
    }),
  );

  router.patch(
    "/stock/adjust",
    handle(async (req, res) => {
      const result = await client.call("AdjustStock", req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Stock adjusted",
        data: result.item,
      });
    }),
  );

  router.get(
    "/shop",
    handle(async (req, res) => {
      const result = await client.call("GetShopInventory", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data: result.items ?? [] });
    }),
  );

  router.get(
    "/movements/:variantId",
    handle(async (req, res) => {
      const result = await client.call(
        "GetStockMovements",
        {
          productVariantId: req.params.variantId,
          limit: Number(req.query.limit) || 20,
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({ success: true, data: result.items ?? [] });
    }),
  );

  router.get(
    "/variants/:variantId",
    handle(async (req, res) => {
      const result = await client.call(
        "GetStockByVariant",
        { productVariantId: req.params.variantId },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({ success: true, data: result.item });
    }),
  );

  router.post(
    "/variants/batch",
    handle(async (req, res) => {
      const result = await client.call(
        "GetStockByVariants",
        {
          productVariantIds: Array.isArray(req.body?.productVariantIds)
            ? req.body.productVariantIds
            : [],
        },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({ success: true, data: result.items ?? [] });
    }),
  );

  return router;
}
