# Open Innovation Marketplace

A full-stack SaaS platform where companies publish real-world innovation challenges and innovators submit solutions, collaborate in real time, receive structured feedback, and earn verifiable SHA-256 certificates.

- **Live Frontend:** https://open-innovation-marketplace.vercel.app/
- **Backend API:** https://oim-backend.onrender.com/
- **Repository:** https://github.com/shivamrokade6411/Open-Innovation-Marketplace

---

## Key Features

### Authentication & Security
- Public registration strictly restricted to `innovator` and `company` roles (admin accounts are provisioned exclusively via CLI script).
- Password hashing with `bcryptjs` (12 salt rounds).
- **HTTP-only cookie authentication** (`accessToken`, `refreshToken`, `userRole`) with short-lived access JWTs (15 min) and rotating, hashed refresh tokens (7–30 days, capped at 5 active sessions per user).
- Reuse detection on refresh token rotation (revokes all sessions if a revoked token is replayed).
- Database-backed, expiring **email verification** and **password reset** flows using SHA-256 token hashes.
- Change-password endpoint that revokes existing sessions.
- Role-based access control (RBAC) and **resource ownership checks** on challenges, submissions, workspaces, reviews, grading, feedback, hiring pipelines, and certificates.
- Input validation with **Zod**, ReDoS-safe escaped regex queries, SSRF URL guards, Helmet security headers, strict CORS origin allowlisting, and tiered rate limiting with automatic bucket cleanup.

### Core Modules
- **Companies:** Registration with automatic `Company` profile creation, challenge creation/editing/publishing/closing, paginated submission review, rubric scoring, shortlisting, winner selection (automatically updates innovator wins and innovation score), real-time dashboard analytics.
- **Innovators:** Registration & skills profile, challenge discovery with search/category/difficulty/industry/skill/deadline/sort/pagination filters, solution submission with Cloudinary file uploads (PDF, video, image, zip), eligible submission editing, submission tracking, bookmarking, verifiable certificates.
- **Admin:** Protected administration center powered by real MongoDB aggregations (users, innovators, verified companies, challenges, active challenges, submissions, 6-month activity chart), company verification, challenge/submission moderation, and CMS blog publishing.
- **Real-Time Collaboration (Socket.IO):** JWT-authenticated `/chat`, `/notifications`, `/feedback`, and `/submissions` namespaces with room-level authorization and MongoDB persistence for messages, workspace comments/tasks/versions, and notifications.
- **Verifiable Certificates:** SHA-256 hash + QR code generation with public verification endpoint (no recipient email exposed).
- **Advisory AI Feedback (Optional):** If `OPENAI_API_KEY` is configured, generates advisory feedback (problem understanding, technical implementation, innovation, strengths, improvements) without overwriting human reviewer scores. When unconfigured, endpoints cleanly return HTTP `503 AI_NOT_CONFIGURED`.
- **Payments Status:** Disabled in this version (returns HTTP `503 PAYMENTS_DISABLED`). Unverified webhooks and mock checkouts are rejected.

---

## Architecture

```mermaid
flowchart LR
  User["Browser / Client"] -->|"HTTPS + HttpOnly Cookies"| FE["Next.js 14 Frontend (Vercel)"]
  FE -->|"/api/* rewrite proxy"| BE["Express + TypeScript API (Render)"]
  User -->|"Authenticated Socket.IO"| BE
  BE --> Mongo[("MongoDB Atlas")]
  BE --> Redis[("Redis (Optional Cache / Queue)")]
  BE --> Cloud["Cloudinary (File Uploads)"]
  BE -.->|"Optional"| OpenAI["OpenAI API (Advisory Feedback)"]
  BE -.->|"Optional"| SMTP["SMTP / Nodemailer"]
```

---

## Tech Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Redux Toolkit, TanStack Query, React Hook Form, Zod, Axios, Socket.IO Client, Recharts, Framer Motion.
- **Backend:** Node.js 20+, Express.js, TypeScript, MongoDB Atlas, Mongoose, Redis, Bull, Socket.IO, JWT, bcryptjs, Helmet, Winston, Zod.
- **Integrations:** Cloudinary, OpenAI API (optional), Nodemailer/SMTP (optional).
- **Testing & CI:** Node Test Runner (`tsx --test`), GitHub Actions, Docker.

---

## Repository Structure

```text
apps/
  backend/        Express + TypeScript API, Mongoose models, Socket.IO, Bull queue, tests
  frontend/       Next.js 14 App Router SaaS UI, Redux Toolkit, TanStack Query, tests
packages/
  shared/         Shared TypeScript interfaces and domain constants (@oim/shared)
.github/workflows/ CI, backend deploy, and frontend deploy pipelines
docker-compose.yml Local MongoDB, Redis, backend, and frontend stack
```

---

## Local Setup

1. **Install dependencies:**
   ```bash
   pnpm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (each 16+ random chars), `FRONTEND_URL`, and `NEXT_PUBLIC_BACKEND_URL`. Redis, Cloudinary, OpenAI, and SMTP are optional for basic local runs.
3. **Build shared types:**
   ```bash
   pnpm --filter @oim/shared build
   ```
4. **Provision an admin account (optional, secure CLI):**
   ```bash
   ADMIN_NAME="Admin" ADMIN_EMAIL="admin@yourdomain.com" ADMIN_PASSWORD="StrongPassword123!" pnpm --filter backend create-admin
   ```
5. **Sync MongoDB indexes (recommended for production):**
   ```bash
   pnpm --filter backend create-indexes
   ```
6. **Start development servers:**
   ```bash
   pnpm dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:5000`
   - Health check: `GET http://localhost:5000/api/health`

---

## Key API Endpoints

| Area | Endpoints |
|---|---|
| Health & Public | `GET /api/health`, `GET /api/platform-stats`, `GET /api/leaderboard`, `GET /api/companies`, `GET /api/companies/:slug`, `GET /api/blog`, `GET /api/blog/:slug`, `GET /api/certificates/verify/:hash` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh-token`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `GET /api/auth/verify-email/:token`, `GET /api/auth/me`, `PUT /api/auth/profile`, `GET /api/auth/socket-token` |
| Challenges | `GET /api/challenges`, `GET /api/challenges/:id`, `POST /api/challenges`, `PUT /api/challenges/:id`, `DELETE /api/challenges/:id`, `POST /api/challenges/:id/publish`, `POST /api/challenges/:id/close`, `GET /api/challenges/my/posted`, `GET /api/challenges/:id/submissions`, `GET /api/challenges/:id/analytics` |
| Submissions | `POST /api/submissions`, `GET /api/submissions/my`, `GET /api/submissions/:id`, `PUT /api/submissions/:id`, `POST /api/submissions/:id/review`, `POST /api/submissions/:id/shortlist`, `POST /api/submissions/:id/winner`, `GET /api/submissions/challenge/:challengeId/tracker`, `GET /api/submissions/challenge/:challengeId/stats` |
| Dashboards | `GET /api/dashboards/participant`, `GET /api/dashboards/company`, `GET/POST /api/dashboards/challenges/:challengeId/save` |
| Real-Time | `GET/PATCH/DELETE /api/notifications`, `GET/POST /api/messages/conversations`, `GET/POST /api/messages/conversations/:id/messages`, `GET /api/messages/users` |
| Collaboration | `/api/teams/*`, `/api/workspaces/:submissionId/*`, `/api/submissions/:submissionId/feedback`, `/api/submissions/:submissionId/reviews`, `/api/hiring/*` |
| Certificates | `POST /api/certificates`, `GET /api/certificates/user/my-certificates`, `GET /api/certificates/:certificateId`, `GET /api/certificates/verify/:hash` |
| Admin (`admin` only) | `GET /api/admin/users`, `GET /api/admin/analytics`, `POST /api/admin/companies/:companyId/verify`, `POST /api/admin/challenges/:challengeId/moderate`, `POST /api/admin/submissions/:submissionId/moderate`, `POST /api/blog` |
| Advisory AI | `POST/GET /api/submissions/:submissionId/grade`, `GET /api/grading/submissions`, `POST /api/grading/:submissionId/override`, `POST/GET /api/submissions/:submissionId/sustainability` |

---

## Testing & Verification

```bash
pnpm typecheck          # TypeScript checks across shared, backend, frontend
pnpm test               # Backend security/HTTP integration + frontend checks
pnpm --filter backend build
pnpm --filter frontend build
```

---

## Deployment

- **Backend (Render):** Deploy `apps/backend` via Docker (`apps/backend/Dockerfile`). Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL` (your Vercel URL), and `COOKIE_SAME_SITE=lax` (same-origin via Next.js rewrites) or `none` (direct cross-site HTTPS).
- **Frontend (Vercel):** Uses root `vercel.json`. Set `NEXT_PUBLIC_BACKEND_URL` to your Render backend URL. Do not store backend secrets in frontend environment variables.

---

## Known Limitations

- Online prize payments (Stripe/Razorpay) are intentionally disabled until verified provider keys and signed webhooks are configured.
- Advisory AI feedback requires a valid `OPENAI_API_KEY`; without it, AI endpoints return `503 AI_NOT_CONFIGURED`.
- Email verification and password reset emails require SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`).
- Rate limiting uses an in-memory store with TTL cleanup; for multi-instance horizontal scaling, migrate buckets to Redis.
- Unused legacy `apps/frontend/prisma/` and `apps/frontend/src/app/api/` files remain in the repository for reference but are shadowed by the Next.js rewrite proxy to Express and are not used at runtime.
