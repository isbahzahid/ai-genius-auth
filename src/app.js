/**
 * app.js — AI-Genius Express Application
 *
 * Boots the server, wires up middleware, mounts routers, and attaches
 * the global error handler as the last middleware in the chain.
 */

require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/authRoutes");
const aiRoutes = require("./routes/aiRoutes");
const { globalErrorHandler } = require("./utils/errorHandler");

const app = express();

// ─── Core Middleware ──────────────────────────────────────────────────────────
app.use(express.json());           // parse JSON request bodies
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());           // parse cookies (needed for refresh token)

// ─── Request Logger (dev only) ────────────────────────────────────────────────
if (process.env.NODE_ENV === "development") {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
  });
}

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);

// ─── Root health-check ────────────────────────────────────────────────────────
app.get("/", (_req, res) => {
  res.json({
    service: "AI-Genius API",
    version: "1.0.0",
    status: "operational",
    endpoints: {
      auth: {
        login: "POST /api/auth/login",
        refresh: "POST /api/auth/refresh",
        logout: "POST /api/auth/logout",
      },
      ai: {
        freeModel: "GET /api/ai/free-model",
        premiumModel: "POST /api/ai/premium-model",
        purgeCache: "DELETE /api/ai/purge-cache",
      },
    },
  });
});

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.all("*", (req, res) => {
  res.status(404).json({
    status: "fail",
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// ─── Global Error Handler (must be last) ─────────────────────────────────────
app.use(globalErrorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 AI-Genius server running in ${process.env.NODE_ENV} mode`);
  console.log(`   Local: http://localhost:${PORT}\n`);
  console.log("   Pre-seeded test accounts:");
  console.log("   ┌─────────────────────────────┬───────────────┬──────────────┐");
  console.log("   │ Email                       │ Password      │ Role         │");
  console.log("   ├─────────────────────────────┼───────────────┼──────────────┤");
  console.log("   │ admin@ai-genius.com         │ Admin@123     │ Admin        │");
  console.log("   │ premium@ai-genius.com       │ Premium@123   │ Premium_User │");
  console.log("   │ free@ai-genius.com          │ Free@123      │ Free_User    │");
  console.log("   └─────────────────────────────┴───────────────┴──────────────┘\n");
});

module.exports = app;
