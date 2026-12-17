import { type RequestHandler, Router } from "express";
import { validateRequest } from "../../middlewares/validate.middleware";
import { asyncHandler } from "../../utils/async-handler";
import type { AdminController } from "./admin.controller";
import { adminLoginBodySchema, listUsersQuerySchema } from "./admin.schema";

export function createAdminRouter(
  controller: AdminController,
  requireKeycloakAdmin: RequestHandler,
): Router {
  const router = Router();

  router.post(
    "/auth/login",
    validateRequest({ body: adminLoginBodySchema }),
    asyncHandler(controller.login),
  );

  router.get(
    "/users",
    requireKeycloakAdmin,
    validateRequest({ query: listUsersQuerySchema }),
    asyncHandler(controller.listUsers),
  );

  return router;
}
