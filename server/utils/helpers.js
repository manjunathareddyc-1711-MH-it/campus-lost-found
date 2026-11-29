import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export class AppError extends Error {
  constructor(message, status = 500, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.expected = true;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const UPLOAD_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../public/uploads'
);

export async function removeImage(filename) {
  if (!filename) return;
  // basename() blocks path traversal even if the DB value were tampered with
  await fs.unlink(path.join(UPLOAD_DIR, path.basename(filename))).catch(() => {});
}
