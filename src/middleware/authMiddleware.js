/**
 * authMiddleware.js — Authentication & Authorization Middleware
 *
 * protect    — verifies the Bearer access token and attaches req.user
 * restrictTo — RBAC factory; restricts a route to certain roles
 */

const { verifyAccessToken } = require("../utils/tokenUtils");
const { AppError } = require("../utils/errorHandler");
const db = require("../models/db");

// ─── protect ─────────────────────────────────────────────────────────────────
/**
 * Reads the `Authorization: Bearer <token>` header, verifies the JWT
 * signature & expiry, then attaches the decoded payload to `req.user`.
 *
 * Returns:
 *   401  if no/malformed token
 *   401  if token is expired (client should call /api/auth/refresh)
 *   401  if the user no longer exists in the database
 */
const protect = (req, res, next) => {
  try {
    // 1. Extract token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(
        new AppError(
          "No access token provided. Please log in to get access.",
          401
        )
      );
    }

    const token = authHeader.split(" ")[1];

    // 2. Verify signature & expiry (throws on failure)
    const decoded = verifyAccessToken(token);

    // 3. Check the user still exists (handles deleted-account edge-case)
    const currentUser = db.findUserById(decoded.id);
    if (!currentUser) {
      return next(
        new AppError(
          "The user belonging to this token no longer exists.",
          401
        )
      );
    }

    // 4. Attach safe user payload (no password) to the request
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (err) {
    // jwt.verify throws JsonWebTokenError / TokenExpiredError — the global
    // error handler will transform these into clean 401 responses.
    next(err);
  }
};

// ─── restrictTo ──────────────────────────────────────────────────────────────
/**
 * RBAC middleware factory.
 *
 * Usage:  router.delete('/purge-cache', protect, restrictTo('Admin'), handler)
 *
 * @param {...string} roles  Allowed roles, e.g. 'Admin', 'Premium_User'
 * @returns Express middleware
 *
 * Returns:
 *   403  if the authenticated user's role is not in the allowed list
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. This resource requires one of the following roles: ${roles.join(", ")}.`,
          403
        )
      );
    }
    next();
  };
};

module.exports = { protect, restrictTo };
