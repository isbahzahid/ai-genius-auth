/**
 * aiRoutes.js — /api/ai/*
 *
 * Every route is first guarded by `protect` (authentication).
 * Certain routes are further guarded by `restrictTo` (RBAC).
 *
 * Role hierarchy used in this platform:
 *   Free_User   — basic access
 *   Premium_User — advanced AI features
 *   Admin        — full control including maintenance operations
 */

const express = require("express");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
  getFreeModel,
  postPremiumModel,
  purgeCache,
} = require("../controllers/aiController");

const router = express.Router();

// All routes in this file require a valid access token
router.use(protect);

// GET  /api/ai/free-model      — any authenticated user
router.get("/free-model", getFreeModel);

// POST /api/ai/premium-model   — Premium_User and Admin only
router.post(
  "/premium-model",
  restrictTo("Premium_User", "Admin"),
  postPremiumModel
);

// DELETE /api/ai/purge-cache   — Admin only
router.delete(
  "/purge-cache",
  restrictTo("Admin"),
  purgeCache
);

module.exports = router;
