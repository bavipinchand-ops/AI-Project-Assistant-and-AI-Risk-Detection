import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink, readFile } from "fs/promises";
import path from "path";

export interface StoredFile {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageProvider {
  upload(opts: {
    buffer: Buffer;
    filename: string;
    contentType: string;
    folder?: string;
  }): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  getUrl(key: string): Promise<string>;
  read(key: string): Promise<Buffer>;
}

class LocalStorageProvider implements StorageProvider {
  private root: string;

  constructor(root = process.env.STORAGE_LOCAL_PATH || "./storage/uploads") {
    this.root = path.resolve(root);
  }

  private async ensureDir(dir: string) {
    await mkdir(dir, { recursive: true });
  }

  async upload(opts: {
    buffer: Buffer;
    filename: string;
    contentType: string;
    folder?: string;
  }): Promise<StoredFile> {
    const ext = path.extname(opts.filename) || "";
    const folder = opts.folder || "files";
    const key = `${folder}/${randomUUID()}${ext}`;
    const fullPath = path.join(this.root, key);
    await this.ensureDir(path.dirname(fullPath));
    await writeFile(fullPath, opts.buffer);
    return {
      key,
      url: `/api/files/${encodeURIComponent(key)}`,
      mimeType: opts.contentType,
      sizeBytes: opts.buffer.length,
    };
  }

  async delete(key: string): Promise<void> {
    const fullPath = path.join(this.root, key);
    try {
      await unlink(fullPath);
    } catch {
      // ignore missing
    }
  }

  async getUrl(key: string): Promise<string> {
    return `/api/files/${encodeURIComponent(key)}`;
  }

  async read(key: string): Promise<Buffer> {
    return readFile(path.join(this.root, key));
  }
}

/** Ready for future S3 / R2 / Supabase implementations */
class S3StorageProvider implements StorageProvider {
  async upload(): Promise<StoredFile> {
    throw new Error("S3 storage is not configured. Set STORAGE_PROVIDER=local for MVP.");
  }
  async delete(): Promise<void> {
    throw new Error("S3 storage is not configured.");
  }
  async getUrl(): Promise<string> {
    throw new Error("S3 storage is not configured.");
  }
  async read(): Promise<Buffer> {
    throw new Error("S3 storage is not configured.");
  }
}

export function getStorage(): StorageProvider {
  const provider = process.env.STORAGE_PROVIDER || "local";
  if (provider === "s3") return new S3StorageProvider();
  return new LocalStorageProvider();
}

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const ALLOWED_DOCUMENT_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
