/**
 * db.js — Mock In-Memory Database
 *
 * Simulates a real database. In production, swap these stores with
 * MongoDB collections or PostgreSQL tables.
 *
 * Pre-seeded users (plain passwords shown for dev/testing only):
 *   admin@ai-genius.com        / Admin@123      → Admin
 *   premium@ai-genius.com      / Premium@123    → Premium_User
 *   free@ai-genius.com         / Free@123       → Free_User
 */

const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

// ─── Users Store ──────────────────────────────────────────────────────────────
// Passwords are pre-hashed (salt rounds = 10) so the DB never holds plaintext.
const SALT_ROUNDS = 10;

const users = [
  {
    id: uuidv4(),
    email: "admin@ai-genius.com",
    password: bcrypt.hashSync("Admin@123", SALT_ROUNDS),
    role: "Admin",
  },
  {
    id: uuidv4(),
    email: "premium@ai-genius.com",
    password: bcrypt.hashSync("Premium@123", SALT_ROUNDS),
    role: "Premium_User",
  },
  {
    id: uuidv4(),
    email: "free@ai-genius.com",
    password: bcrypt.hashSync("Free@123", SALT_ROUNDS),
    role: "Free_User",
  },
];

// ─── Refresh-Token Whitelist ──────────────────────────────────────────────────
// Maps  refreshToken (string) → { userId, expiresAt (Date) }
// Stored server-side so tokens can be revoked at will (logout, password change).
const refreshTokenStore = new Map();

// ─── DB Helper Methods ────────────────────────────────────────────────────────
const db = {
  // Users
  findUserByEmail: (email) =>
    users.find((u) => u.email === email.toLowerCase()) || null,

  findUserById: (id) => users.find((u) => u.id === id) || null,

  // Refresh tokens
  saveRefreshToken: (token, userId, expiresAt) => {
    refreshTokenStore.set(token, { userId, expiresAt });
  },

  findRefreshToken: (token) => refreshTokenStore.get(token) || null,

  deleteRefreshToken: (token) => {
    refreshTokenStore.delete(token);
  },

  deleteAllUserRefreshTokens: (userId) => {
    for (const [token, data] of refreshTokenStore.entries()) {
      if (data.userId === userId) refreshTokenStore.delete(token);
    }
  },
};

module.exports = db;
