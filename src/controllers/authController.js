/**
 * authController.js — Authentication Business Logic
 *
 * POST /api/auth/login    → verify credentials, issue access + refresh tokens
 * POST /api/auth/refresh  → silently refresh the access token via cookie
 * POST /api/auth/logout   → revoke the refresh token & clear the cookie
 */

const bcrypt = require("bcryptjs");
const db = require("../models/db");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  refreshTokenExpiresAt,
} = require("../utils/tokenUtils");
const { AppError } = require("../utils/errorHandler");

// ─── Cookie config ────────────────────────────────────────────────────────────
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const refreshCookieOptions = {
  httpOnly: true,                                  // inaccessible to JS — XSS mitigation
  secure: process.env.NODE_ENV === "production",   // HTTPS only in prod
  sameSite: process.env.COOKIE_SAME_SITE || "Strict", // CSRF mitigation
  maxAge: SEVEN_DAYS_MS,
  path: "/api/auth",                               // cookie only sent to /api/auth/*
};

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Basic input validation
    if (!email || !password) {
      return next(new AppError("Please provide email and password.", 400));
    }

    // 2. Look up the user
    const user = db.findUserByEmail(email);
    if (!user) {
      // Use a generic message to avoid user-enumeration attacks
      return next(new AppError("Invalid email or password.", 401));
    }

    // 3. Compare the submitted password against the stored hash
    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return next(new AppError("Invalid email or password.", 401));
    }

    // 4. Issue tokens
    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = signRefreshToken({ id: user.id });

    // 5. Persist refresh token in whitelist (enables server-side revocation)
    db.saveRefreshToken(refreshToken, user.id, refreshTokenExpiresAt(refreshToken));

    // 6. Send refresh token as httpOnly cookie, access token in JSON body
    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

    res.status(200).json({
      status: "success",
      message: "Logged in successfully.",
      accessToken,           // client stores this in memory / state (not localStorage)
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/refresh ───────────────────────────────────────────────────
const refresh = async (req, res, next) => {
  try {
    // 1. Read refresh token from the httpOnly cookie
    const incomingToken = req.cookies?.refreshToken;
    if (!incomingToken) {
      return next(
        new AppError("No refresh token found. Please log in again.", 401)
      );
    }

    // 2. Verify the JWT signature & expiry
    let decoded;
    try {
      decoded = verifyRefreshToken(incomingToken);
    } catch {
      return next(
        new AppError(
          "Refresh token is invalid or has expired. Please log in again.",
          401
        )
      );
    }

    // 3. Check token exists in the server-side whitelist
    const storedToken = db.findRefreshToken(incomingToken);
    if (!storedToken) {
      return next(
        new AppError(
          "Refresh token has been revoked. Please log in again.",
          401
        )
      );
    }

    // 4. Confirm the user still exists
    const user = db.findUserById(decoded.id);
    if (!user) {
      return next(new AppError("User no longer exists.", 401));
    }

    // 5. Rotate: revoke old token, issue new refresh token (best practice)
    db.deleteRefreshToken(incomingToken);

    const newRefreshToken = signRefreshToken({ id: user.id });
    db.saveRefreshToken(
      newRefreshToken,
      user.id,
      refreshTokenExpiresAt(newRefreshToken)
    );

    // 6. Issue new access token
    const newAccessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    // 7. Update the cookie with the rotated refresh token
    res.cookie("refreshToken", newRefreshToken, refreshCookieOptions);

    res.status(200).json({
      status: "success",
      message: "Access token refreshed successfully.",
      accessToken: newAccessToken,
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/logout ────────────────────────────────────────────────────
const logout = (req, res, next) => {
  try {
    const incomingToken = req.cookies?.refreshToken;
    if (incomingToken) {
      db.deleteRefreshToken(incomingToken);
    }

    // Clear the cookie
    res.clearCookie("refreshToken", { path: "/api/auth" });

    res.status(200).json({
      status: "success",
      message: "Logged out successfully.",
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { login, refresh, logout };
