# Open Innovation Marketplace

A full-stack SaaS platform where **companies publish innovation challenges** and **innovators discover problems, collaborate in teams, submit solutions, receive feedback & grading, and earn certificates and rewards**.

## Live Deployment

- **Frontend (Vercel):** https://open-innovation-marketplace.vercel.app
- **Backend API (Render):** https://oim-backend.onrender.com
- **Health Check:** https://open-innovation-marketplace.vercel.app/api/health

## Architecture

```text
Browser
  │
  ▼
Next.js 14 Frontend (Vercel)
  │  /api/* proxy rewrites
  ▼
Express + Socket.IO API (Render / Docker)
  ├── MongoDB Atlas (primary database via Mongoose)
  └── Upstash Redis (caching & Bull job queues)
```

## Key Features

- **Authentication & Role-Based Access:** Registration, login, JWT access/refresh token rotation, HTTP-only cookies, email verification, password reset, and roles (`innovator`, `company`, `admin`).
- **Challenges & Discovery:** Browse, search, filter, and sort innovation challenges by category, difficulty, industry, skill, prize pool, deadline, and status.
- **Company & Innovator Profiles:** Public company profiles with active challenges and stats, innovator profiles, and leaderboards.
- **Submissions & Collaboration:** Submit solutions with version tracking, form teams, and collaborate in realtime workspaces powered by Socket.IO (`/chat`, `/notifications`, `/submissions`, `/feedback`).
- **Review, Feedback & Grading:** Structured evaluation workflows, scoring, feedback panels, and submission moderation.
- **Certificates & Verification:** Issue certificates and verify them publicly at `/certificates/verify`.
- **Hiring, Payments & Blog:** Hiring pipelines, Razorpay/Stripe payment integrations, platform analytics, blog posts, and admin dashboard.
- **AI-Assisted Processing:** Background Bull queue (`ai-processing`) for OpenAI-assisted submission feedback and analysis.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Redux Toolkit, TanStack Query, React Hook Form, Zod, Axios, Socket.IO Client, Radix UI, Framer Motion, Recharts, Chart.js |
| **Backend** | Node.js 20+, Express.js, TypeScript, MongoDB & Mongoose, Redis & Bull, Socket.IO, JWT, Zod, Helmet, Winston, Nodemailer |
| **Integrations** | Cloudinary (uploads), OpenAI (AI processing), Razorpay & Stripe (payments), Prisma (PostgreSQL tooling in `apps/frontend`) |
| **Monorepo & Tooling** | pnpm workspaces (`pnpm@9.1.0`), Turborepo |
| **Deployment & DevOps** | Vercel (frontend), Render + Docker (backend), MongoDB Atlas, Upstash Redis, Docker Compose, GitHub Actions |

## Repository Structure

```text
Open-Innovation-Marketplace/
├── apps/
│   ├── frontend/              # Next.js 14 App Router application
│   │   ├── src/app/           # Public, auth, protected, and API routes
│   │   ├── src/components/    # Reusable UI and feature components
│   │   ├── src/hooks/         # Custom hooks (including useSocket)
│   │   ├── src/services/      # Shared Axios API client
│   │   ├── src/store/         # Redux Toolkit state (authSlice)
│   │   ├── prisma/            # Prisma schema and seed data
│   │   └── Dockerfile
│   └── backend/               # Express + Socket.IO API server
│       ├── src/app.ts         # Express app, middleware, and route mounting
│       ├── src/server.ts      # HTTP & Socket.IO server startup
│       ├── src/config/        # MongoDB, Redis, email, OpenAI, Cloudinary
│       ├── src/controllers/   # Request handlers
│       ├── src/models/        # Mongoose schemas
│       ├── src/routes/        # API route definitions (/api/*)
│       ├── src/middleware/    # Auth, role, rate limiter, upload, error handling
│       ├── src/jobs/          # Bull background queues
│       ├── src/sockets/       # Socket.IO namespaces
│       ├── src/scripts/       # Database seed & index scripts
│       └── Dockerfile
├── packages/
│   └── shared/                # Shared TypeScript types and constants (@oim/shared)
├── .github/workflows/         # CI and deployment workflows
├── docker-compose.yml         # Local full-stack container setup
├── vercel.json                # Vercel monorepo configuration
└── package.json
```

## Local Development

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker Desktop (for local MongoDB & Redis)

### Quick Start

1. Clone the repository:
   ```bash
   git clone https://github.com/shivamrokade6411/Open-Innovation-Marketplace.git
   cd Open-Innovation-Marketplace
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
   Fill in matching values for `apps/backend/.env` and `apps/frontend/.env.local`.
3. Start MongoDB and Redis:
   ```bash
   docker-compose up -d mongodb redis
   ```
4. Install dependencies:
   ```bash
   pnpm install
   ```
5. Start the dev stack:
   ```bash
   pnpm dev
   ```
6. Open locally:
   - Frontend: http://localhost:3000
   - Backend health: http://localhost:5000/api/health

### Useful Scripts

```bash
pnpm dev             # Start frontend + backend locally
pnpm build           # Build frontend
pnpm typecheck       # TypeScript check across workspaces
pnpm lint            # Run lint tasks
pnpm test            # Run test tasks
```

## Production Deployment

- **Frontend (Vercel):** Set **Root Directory** to `apps/frontend`, add `NEXT_PUBLIC_BACKEND_URL` (Render URL, no trailing slash), `FRONTEND_URL`, `NEXTAUTH_URL`, and `NEXTAUTH_SECRET` in **Environment Variables**. Configuration lives in [vercel.json](./vercel.json).
- **Backend (Render):** Deploy as a **Docker** Web Service from repo root using `apps/backend/Dockerfile`. Configure `NODE_ENV=production`, `PORT=5000`, `MONGODB_URI`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `FRONTEND_URL`.
- **Optional Production Integrations:** Configure `SMTP_*` (required for email verification/password reset in production), `CLOUDINARY_*`, `OPENAI_API_KEY`, `STRIPE_*`, and `RAZORPAY_*` as needed.

## License

Private repository — add a license file if you plan to open-source this project.
