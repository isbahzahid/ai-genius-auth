/**
 * errorHandler.js — Centralised Error Handling
 *
 * 1. AppError  – operational errors with a known HTTP status code.
 * 2. globalErrorHandler – Express error-handler middleware that serialises
 *    every error into a consistent JSON shape and logs it appropriately.
 */

// ─── Operational Error Class ──────────────────────────────────────────────────
class AppError extends Error {
  /**
   * @param {string} message  Human-readable error description
   * @param {number} statusCode  HTTP status code (4xx / 5xx)
   */
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = String(statusCode).startsWith("4") ? "fail" : "error";
    this.isOperational = true;   // distinguishes our errors from programmer bugs

    Error.captureStackTrace(this, this.constructor);
  }
}

// ─── JWT-Specific Error Transformers ─────────────────────────────────────────
const handleJWTError = () =>
  new AppError("Invalid token. Please log in again.", 401);

const handleJWTExpiredError = () =>
  new AppError("Your token has expired. Please log in again.", 401);

// ─── Global Error Handler Middleware ─────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
  let error = { ...err, message: err.message };

  // Transform known JWT library errors into clean operational errors
  if (err.name === "JsonWebTokenError") error = handleJWTError();
  if (err.name === "TokenExpiredError") error = handleJWTExpiredError();

  const statusCode = error.statusCode || 500;
  const status = error.status || "error";

  // Development: include the stack trace for easier debugging
  if (process.env.NODE_ENV === "development") {
    return res.status(statusCode).json({
      status,
      message: error.message,
      stack: err.stack,
    });
  }

  // Production: only expose operational errors; hide programmer mistakes
  if (error.isOperational) {
    return res.status(statusCode).json({
      status,
      message: error.message,
    });
  }

  // Unexpected / programming error — log it and send a generic response
  console.error("💥 UNEXPECTED ERROR:", err);
  return res.status(500).json({
    status: "error",
    message: "Something went wrong. Please try again later.",
  });
};

module.exports = { AppError, globalErrorHandler };
