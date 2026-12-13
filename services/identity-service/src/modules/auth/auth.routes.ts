import { Router } from "express";
import { validateRequest } from "../../middlewares/validate.middleware";
import { asyncHandler } from "../../utils/async-handler";
import type { AuthController } from "./auth.controller";
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  resendOtpBodySchema,
  resetPasswordBodySchema,
  signupBodySchema,
  verifyOtpBodySchema,
} from "./auth.schema";

export function createAuthRouter(controller: AuthController): Router {
  const router = Router();

  router.post(
    "/signup",
    validateRequest({ body: signupBodySchema }),
    asyncHandler(controller.signup),
  );

  router.post("/login", validateRequest({ body: loginBodySchema }), asyncHandler(controller.login));

  router.post(
    "/otp/verify",
    validateRequest({ body: verifyOtpBodySchema }),
    asyncHandler(controller.verifyOtp),
  );

  router.post(
    "/otp/resend",
    validateRequest({ body: resendOtpBodySchema }),
    asyncHandler(controller.resendOtp),
  );

  router.post(
    "/forgot-password",
    validateRequest({ body: forgotPasswordBodySchema }),
    asyncHandler(controller.forgotPassword),
  );

  router.post(
    "/reset-password",
    validateRequest({ body: resetPasswordBodySchema }),
    asyncHandler(controller.resetPassword),
  );

  return router;
}
