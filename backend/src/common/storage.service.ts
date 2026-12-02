import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';

export interface StoredObject {
  provider: 'local';
  storageKey: string;
}

export interface StorageProvider {
  putObject(folder: string, originalName: string, buffer: Buffer): Promise<StoredObject>;
  getObjectStream(storageKey: string): Promise<{ fullPath: string; size: number }>;
  deleteObject(storageKey: string): Promise<void>;
}

class LocalDiskStorageProvider implements StorageProvider {
  private readonly rootDir = path.resolve(env.UPLOAD_DIR);

  private resolveSafePath(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(this.rootDir, normalized);
    if (!fullPath.startsWith(this.rootDir)) {
      throw new Error('Invalid storage key path traversal attempt');
    }
    return fullPath;
  }

  async putObject(folder: string, originalName: string, buffer: Buffer): Promise<StoredObject> {
    const ext = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const storageKey = path.posix.join(folder, `${uuidv4()}${ext}`);
    const fullPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return { provider: 'local', storageKey };
  }

  async getObjectStream(storageKey: string): Promise<{ fullPath: string; size: number }> {
    const fullPath = this.resolveSafePath(storageKey);
    const stat = await fs.stat(fullPath);
    return { fullPath, size: stat.size };
  }

  async deleteObject(storageKey: string): Promise<void> {
    try {
      const fullPath = this.resolveSafePath(storageKey);
      await fs.unlink(fullPath);
    } catch {
      // Ignore if file already missing on disk
    }
  }
}

export const storageService: StorageProvider = new LocalDiskStorageProvider();