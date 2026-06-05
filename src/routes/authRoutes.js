/**
 * authRoutes.js — /api/auth/*
 */

const express = require("express");
const { login, refresh, logout } = require("../controllers/authController");

const router = express.Router();

// POST /api/auth/login    — issue tokens
router.post("/login", login);

// POST /api/auth/refresh  — silent access-token renewal via httpOnly cookie
router.post("/refresh", refresh);

// POST /api/auth/logout   — revoke refresh token & clear cookie
router.post("/logout", logout);

module.exports = router;
