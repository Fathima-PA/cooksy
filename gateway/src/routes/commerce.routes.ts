import { Router } from "express";
import { HttpStatus } from "../enums/http-status.enum";
import type { CommerceGrpcClient } from "../grpc/commerce.grpc.client";
import { asyncGrpcRoute, getCallContext } from "../utils/grpc-helper";

export function createCommerceGatewayRouter(client: CommerceGrpcClient): Router {
  const router = Router();
  const handle = (fn: Parameters<typeof asyncGrpcRoute>[1]) =>
    asyncGrpcRoute("commerce-service", fn);

  // Shopping Cart
  router.get(
    "/cart",
    handle(async (req, res) => {
      const data = await client.call("GetCart", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data });
    }),
  );

  router.post(
    "/cart/items",
    handle(async (req, res) => {
      const data = await client.call("AddToCart", req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Added to cart",
        data,
      });
    }),
  );

  router.patch(
    "/cart/items/:variantId",
    handle(async (req, res) => {
      const data = await client.call(
        "UpdateCartItem",
        { productVariantId: req.params.variantId, quantity: req.body?.quantity },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Cart updated",
        data,
      });
    }),
  );

  router.delete(
    "/cart/items/:variantId",
    handle(async (req, res) => {
      const data = await client.call(
        "RemoveFromCart",
        { productVariantId: req.params.variantId },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Removed from cart",
        data,
      });
    }),
  );

  router.delete(
    "/cart",
    handle(async (req, res) => {
      const data = await client.call("ClearCart", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Cart cleared",
        data,
      });
    }),
  );

  // Wishlist
  router.get(
    "/wishlist",
    handle(async (req, res) => {
      const data = await client.call("GetWishlist", {}, getCallContext(req));
      res.status(HttpStatus.OK).json({ success: true, data });
    }),
  );

  router.post(
    "/wishlist/items",
    handle(async (req, res) => {
      const data = await client.call("AddToWishlist", req.body, getCallContext(req));
      res.status(HttpStatus.CREATED).json({
        success: true,
        message: "Saved to wishlist",
        data,
      });
    }),
  );

  router.delete(
    "/wishlist/items/:variantId",
    handle(async (req, res) => {
      const data = await client.call(
        "RemoveFromWishlist",
        { productVariantId: req.params.variantId },
        getCallContext(req),
      );
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Removed from wishlist",
        data,
      });
    }),
  );

  return router;
}
