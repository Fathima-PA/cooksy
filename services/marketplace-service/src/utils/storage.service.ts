import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";

export interface UploadedFileInput {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  size: number;
}

export interface StoredFileResult {
  key: string;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface IStorageService {
  saveFile(file: UploadedFileInput, folder: string): Promise<StoredFileResult>;
}

export class LocalDiskStorageService implements IStorageService {
  private readonly baseDir: string;

  constructor(uploadDir = env.uploadDir) {
    this.baseDir = path.resolve(process.cwd(), uploadDir);
  }

  public async saveFile(file: UploadedFileInput, folder: string): Promise<StoredFileResult> {
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "general";
    const ext = path.extname(file.originalName).toLowerCase() || ".bin";
    const fileName = `${Date.now()}-${randomUUID()}${ext}`;
    const targetDir = path.join(this.baseDir, safeFolder);

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, fileName), file.buffer);

    const key = `${safeFolder}/${fileName}`;
    const normalizedBase = env.publicBaseUrl.replace(/\/+$/, "");

    return {
      key,
      url: `${normalizedBase}/uploads/${key}`,
      fileName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
    };
  }
}
