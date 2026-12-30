import path from "node:path";
import { type NextFunction, type Request, type Response, Router } from "express";
import multer from "multer";
import { HttpStatus } from "../enums/http-status.enum";
import { BadRequestError } from "../errors/app-error";
import type { IStorageService } from "../utils/storage.service";
import type { ITokenVerifier } from "../utils/token-verifier";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new BadRequestError("Only JPG, PNG, WEBP images or PDF files up to 5 MB are allowed"));
      return;
    }
    cb(null, true);
  },
});

export function createUploadRouter(
  storageService: IStorageService,
  tokenVerifier: ITokenVerifier,
): Router {
  const router = Router();

  router.post(
    "/",
    upload.single("file"),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        await tokenVerifier.verifyAnyAuthenticatedCaller(req.header("authorization"));

        if (!req.file) {
          throw new BadRequestError("No file provided. Send multipart form field 'file'.");
        }

        const folder = typeof req.body?.folder === "string" ? req.body.folder : "products";
        const stored = await storageService.saveFile(
          {
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            buffer: req.file.buffer,
            size: req.file.size,
          },
          folder,
        );

        res.status(HttpStatus.CREATED).json({
          success: true,
          message: "File uploaded successfully",
          data: stored,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
