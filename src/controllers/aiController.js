/**
 * aiController.js — Mock AI Endpoint Handlers
 *
 * These simulate the actual AI model calls that would be made in production.
 * All handlers are protected by authentication & RBAC middleware in the router.
 */

// ─── GET /api/ai/free-model ───────────────────────────────────────────────────
// Accessible by ALL authenticated users (Free_User, Premium_User, Admin)
const getFreeModel = (req, res) => {
  res.status(200).json({
    status: "success",
    model: "ai-genius-free-v1",
    tier: "Free",
    user: req.user.email,
    role: req.user.role,
    result: {
      prompt: "Tell me a fun fact.",
      output:
        "🤖 [Free Model] Did you know? Honey never spoils — archaeologists " +
        "have found 3,000-year-old honey in Egyptian tombs that was still edible!",
      tokensUsed: 42,
      creditsRemaining: 100,
    },
  });
};

// ─── POST /api/ai/premium-model ──────────────────────────────────────────────
// Accessible ONLY by Premium_User and Admin
const postPremiumModel = (req, res) => {
  const { prompt } = req.body;

  res.status(200).json({
    status: "success",
    model: "ai-genius-premium-v3",
    tier: "Premium",
    user: req.user.email,
    role: req.user.role,
    result: {
      prompt: prompt || "Generate a short story.",
      output:
        "🚀 [Premium Model] Once upon a time in a silicon valley far, far away, " +
        "an AI dreamed of electric sheep and perfectly formatted JSON responses...",
      tokensUsed: 512,
      imageUrl: "https://cdn.ai-genius.example.com/generated/img_premium_abc123.png",
      creditsRemaining: 450,
    },
  });
};

// ─── DELETE /api/ai/purge-cache ───────────────────────────────────────────────
// Accessible ONLY by Admin
const purgeCache = (req, res) => {
  res.status(200).json({
    status: "success",
    message: "✅ AI model cache purged successfully.",
    purgedBy: req.user.email,
    purgedAt: new Date().toISOString(),
    stats: {
      entriesRemoved: 1_247,
      memoryFreedMB: 384,
    },
  });
};

module.exports = { getFreeModel, postPremiumModel, purgeCache };
