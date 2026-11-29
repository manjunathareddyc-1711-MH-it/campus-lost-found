import multer from 'multer';

export const notFound = (req, res) =>
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message;
  let errors = err.errors;

  if (err instanceof multer.MulterError) {
    status = 422;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : err.message;
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 422;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors[0].message;
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (err.code === 11000) {
    status = 409;
    message = 'Duplicate entry: this record already exists';
  } else if (!err.expected && status === 500) {
    console.error(err);
    message = process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
  }
  res.status(status).json({ message, ...(errors ? { errors } : {}) });
}
