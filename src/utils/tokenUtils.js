/**
 * tokenUtils.js — JWT Signing & Verification Helpers
 *
 * Centralises all token logic so it is easy to rotate secrets
 * or swap to asymmetric keys (RS256) in the future.
 */

const jwt = require("jsonwebtoken");

// ─── Sign an Access Token ─────────────────────────────────────────────────────
/**
 * @param {{ id, email, role }} payload
 * @returns {string} signed JWT
 */
const signAccessToken = ({ id, email, role }) => {
  return jwt.sign(
    { id, email, role },                      // ← no passwords, ever
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN }   // default 15m
  );
};

// ─── Sign a Refresh Token ─────────────────────────────────────────────────────
/**
 * @param {{ id }} payload  (minimal — only the user id is needed)
 * @returns {string} signed JWT
 */
const signRefreshToken = ({ id }) => {
  return jwt.sign(
    { id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN }  // default 7d
  );
};

// ─── Verify an Access Token ───────────────────────────────────────────────────
/**
 * @param {string} token
 * @returns {{ id, email, role, iat, exp }} decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

// ─── Verify a Refresh Token ───────────────────────────────────────────────────
/**
 * @param {string} token
 * @returns {{ id, iat, exp }} decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

// ─── Parse Refresh Token Expiry as a JS Date ─────────────────────────────────
/**
 * Used when storing the token in the whitelist so we know when it expires.
 * @param {string} token
 * @returns {Date}
 */
const refreshTokenExpiresAt = (token) => {
  const { exp } = jwt.decode(token);
  return new Date(exp * 1000);
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  refreshTokenExpiresAt,
};
