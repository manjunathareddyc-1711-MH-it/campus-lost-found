import { validationResult } from 'express-validator';
import fs from 'node:fs/promises';
import { AppError } from '../utils/helpers.js';

export async function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  // do not keep an uploaded file if the rest of the form is invalid
  if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new AppError(errors[0].message, 422, errors));
}
