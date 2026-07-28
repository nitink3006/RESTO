class AppError extends Error {
  constructor(message, statusCode, errorCode = 'ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  let statusCode = err.statusCode || 500;
  let errorCode = err.errorCode || 'INTERNAL_ERROR';

  // Log to console for dev, or to a logger/Sentry in prod
  console.error(err);

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    error.message = 'Resource not found';
    statusCode = 404;
    errorCode = 'RESOURCE_NOT_FOUND';
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    error.message = 'Duplicate field value entered';
    statusCode = 400;
    errorCode = 'DUPLICATE_KEY_ERROR';
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    error.message = Object.values(err.errors).map(val => val.message).join(', ');
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
  }

  // CSRF token error
  if (err.code === 'EBADCSRFTOKEN') {
    error.message = 'Invalid or missing CSRF token';
    statusCode = 403;
    errorCode = 'EBADCSRFTOKEN';
  }

  // JWT Errors
  if (err.name === 'JsonWebTokenError') {
    error.message = 'Invalid token. Please log in again.';
    statusCode = 401;
    errorCode = 'INVALID_TOKEN';
  }

  if (err.name === 'TokenExpiredError') {
    error.message = 'Token expired. Please log in again.';
    statusCode = 401;
    errorCode = 'TOKEN_EXPIRED';
  }

  // In production, obscure server errors
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    error.message = 'Internal Server Error';
  }

  res.status(statusCode).json({
    success: false,
    errorCode,
    message: error.message || 'Server Error'
  });
};

module.exports = errorHandler;
module.exports.AppError = AppError;
