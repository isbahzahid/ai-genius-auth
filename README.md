# AI-Genius — Secure JWT Auth & RBAC Subsystem

A production-ready authentication and authorization backend built with **Node.js / Express** and **JSON Web Tokens (JWT)**, implementing Role-Based Access Control (RBAC) and full token lifecycle management.

---

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Project Structure](#project-structure)
3. [Setup & Running](#setup--running)
4. [API Reference](#api-reference)
5. [Security Design Decisions](#security-design-decisions)
6. [Testing with cURL](#testing-with-curl)
7. [Role Access Matrix](#role-access-matrix)

---

## Architecture Overview

```
Client
  │
  ├─ Authorization: Bearer <accessToken>   (in every protected request header)
  └─ Cookie: refreshToken=<...>            (httpOnly, set automatically by browser)

Express App
  │
  ├─ /api/auth/*         authRoutes
  │     ├─ POST /login   → verify bcrypt hash → issue Access Token (15m) + Refresh Token (7d)
  │     ├─ POST /refresh → read httpOnly cookie → rotate refresh token → new Access Token
  │     └─ POST /logout  → revoke refresh token from whitelist → clear cookie
  │
  └─ /api/ai/*           aiRoutes
        ├─ protect middleware      → validates Bearer token (JWT_SECRET)
        ├─ restrictTo middleware   → enforces role-based access
        ├─ GET  /free-model        → all authenticated users
        ├─ POST /premium-model     → Premium_User, Admin
        └─ DELETE /purge-cache     → Admin only
```

### Token Flow

```
┌────────────────────────────────────────────────────────────────────┐
│  1. LOGIN                                                          │
│     Client ──POST /api/auth/login──► Server                        │
│     Server ◄── { accessToken } + Set-Cookie: refreshToken         │
│                                                                    │
│  2. AUTHENTICATED REQUEST                                          │
│     Client ──GET /api/ai/free-model──► protect middleware          │
│              Authorization: Bearer <accessToken>                   │
│                                                                    │
│  3. ACCESS TOKEN EXPIRES (after 15 min)                            │
│     Client ──POST /api/auth/refresh──► Server (cookie sent auto)   │
│     Server verifies cookie → rotates token → returns new           │
│             accessToken in JSON body                               │
│                                                                    │
│  4. LOGOUT                                                         │
│     Client ──POST /api/auth/logout──► Server                       │
│     Server deletes token from whitelist + clears cookie            │
└────────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
ai-genius/
├── .env                          # Secrets & config (never commit this)
├── .gitignore
├── package.json
└── src/
    ├── app.js                    # Entry point — Express bootstrap
    ├── models/
    │   └── db.js                 # Mock in-memory database + refresh-token whitelist
    ├── utils/
    │   ├── tokenUtils.js         # JWT sign / verify helpers
    │   └── errorHandler.js       # AppError class + global error handler middleware
    ├── middleware/
    │   └── authMiddleware.js     # protect (authn) + restrictTo (RBAC authz)
    ├── controllers/
    │   ├── authController.js     # login, refresh, logout handlers
    │   └── aiController.js       # mock AI endpoint handlers
    └── routes/
        ├── authRoutes.js         # /api/auth/*
        └── aiRoutes.js           # /api/ai/*
```

---

## Setup & Running

### Prerequisites
- Node.js v18+

### Install & Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) review / edit secrets
cat .env

# 3. Start in development mode
npm run dev

# OR start in production mode
NODE_ENV=production npm start
```

The server starts on **http://localhost:5000** by default.

---

## API Reference

### Auth Endpoints

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| POST | `/api/auth/login` | No | Log in, receive access + refresh tokens |
| POST | `/api/auth/refresh` | No (uses cookie) | Silently refresh the access token |
| POST | `/api/auth/logout` | No (uses cookie) | Revoke refresh token & clear cookie |

### AI Endpoints

| Method | Path | Required Role | Description |
|--------|------|---------------|-------------|
| GET | `/api/ai/free-model` | Any logged-in user | Free-tier AI text generation |
| POST | `/api/ai/premium-model` | Premium_User, Admin | Premium AI text+image generation |
| DELETE | `/api/ai/purge-cache` | Admin only | Purge the AI model cache |

---

## Security Design Decisions

| Concern | Decision |
|---------|----------|
| **Password storage** | `bcrypt` with salt rounds = 10; plaintext never stored |
| **Access token lifetime** | 15 minutes (configurable via `JWT_ACCESS_EXPIRES_IN`) |
| **Refresh token lifetime** | 7 days (configurable via `JWT_REFRESH_EXPIRES_IN`) |
| **Refresh token delivery** | `httpOnly`, `secure`, `sameSite=Strict` cookie — inaccessible to JavaScript |
| **Refresh token whitelist** | Server-side Map stores issued tokens; enables instant revocation |
| **Token rotation** | Each `/refresh` call issues a NEW refresh token and revokes the old one |
| **JWT payload** | Only `id`, `email`, `role` — no passwords or sensitive fields |
| **Secrets** | All in `.env`, loaded via `dotenv`; never hardcoded |
| **Error messages** | Credentials errors use a generic message to prevent user enumeration |
| **Error format** | Centralised `globalErrorHandler` returns consistent `{ status, message }` JSON |

---

## Testing with cURL

### 1. Login as Admin

```bash
curl -s -c cookies.txt -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@ai-genius.com","password":"Admin@123"}' | jq .
```

Save the `accessToken` from the response:
```bash
TOKEN="<paste accessToken here>"
```

### 2. Access the Free Model (any role)

```bash
curl -s -X GET http://localhost:5000/api/ai/free-model \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### 3. Access the Premium Model (Premium_User / Admin only)

```bash
curl -s -X POST http://localhost:5000/api/ai/premium-model \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Write a haiku about APIs."}' | jq .
```

### 4. Purge Cache (Admin only)

```bash
curl -s -X DELETE http://localhost:5000/api/ai/purge-cache \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### 5. Refresh the Access Token (uses the httpOnly cookie saved in cookies.txt)

```bash
curl -s -b cookies.txt -c cookies.txt -X POST \
  http://localhost:5000/api/auth/refresh | jq .
```

### 6. Test 403 — Free user tries to purge cache

```bash
# Login as free user first
curl -s -c cookies_free.txt -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"free@ai-genius.com","password":"Free@123"}' | jq .

FREE_TOKEN="<paste free user accessToken>"

curl -s -X DELETE http://localhost:5000/api/ai/purge-cache \
  -H "Authorization: Bearer $FREE_TOKEN" | jq .
# Expected: 403 Forbidden
```

### 7. Test 401 — Expired / Invalid token

```bash
curl -s -X GET http://localhost:5000/api/ai/free-model \
  -H "Authorization: Bearer invalid.token.here" | jq .
# Expected: 401 Unauthorized
```

### 8. Logout

```bash
curl -s -b cookies.txt -X POST http://localhost:5000/api/auth/logout | jq .
```

---

## Role Access Matrix

```
Endpoint                        Free_User   Premium_User   Admin
─────────────────────────────────────────────────────────────────
GET  /api/ai/free-model            ✅            ✅           ✅
POST /api/ai/premium-model         ❌            ✅           ✅
DELETE /api/ai/purge-cache         ❌            ❌           ✅
```

---

## Pre-Seeded Test Accounts

| Email | Password | Role |
|-------|----------|------|
| admin@ai-genius.com | Admin@123 | Admin |
| premium@ai-genius.com | Premium@123 | Premium_User |
| free@ai-genius.com | Free@123 | Free_User |
