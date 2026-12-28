# Open Innovation Marketplace - Claude Context

## Purpose

Open Innovation Marketplace is a SaaS-style platform where companies publish innovation challenges and innovators submit solutions, collaborate, receive feedback, and earn rewards.

Use this file as repository context before making changes. Prefer existing project patterns and keep edits narrow, type-safe, and verifiable.

## Repository

- Repository: `shivamrokade6411/Open-Innovation-Marketplace`
- Root: monorepo managed with pnpm and Turborepo
- Frontend: `apps/frontend`
- Backend: `apps/backend`
- Shared code: `packages/shared`
- CI workflows: `.github/workflows`

## Technology Stack

### Frontend

- Next.js 14 App Router
- React 18
- TypeScript
- Tailwind CSS
- Redux Toolkit
- TanStack Query
- React Hook Form and Zod
- Axios
- Socket.IO client
- Radix UI
- Framer Motion
- Prisma for frontend database tooling

### Backend

- Node.js 20+
- Express.js
- TypeScript
- MongoDB and Mongoose
- Redis and Bull
- Socket.IO
- Zod
- JWT authentication
- Cloudinary
- OpenAI
- Nodemailer
- Razorpay and Stripe

## Repository Layout

```text
apps/frontend/
  src/app/           Next.js pages and layouts
  src/components/    Shared React components
  src/hooks/         React hooks
  src/lib/           Frontend utilities
  src/services/      API clients
  src/store/         Redux state
  prisma/            Prisma schema and seed data
  public/            Static assets

apps/backend/
  src/app.ts         Express application setup
  src/server.ts      Server and Socket.IO startup
  src/config/        External service configuration
  src/controllers/   HTTP request handlers
  src/routes/        Express route definitions
  src/models/        Mongoose models
  src/middleware/    Authentication, roles, validation, uploads, errors
  src/services/      External integrations and business services
  src/jobs/          Bull queues
  src/sockets/       Realtime event handlers
  src/scripts/       Seed and database utilities

packages/shared/
  src/types/         Shared TypeScript types
  src/constants/     Shared constants
```

## Main Features

- Authentication and role-based access
- Company and innovator profiles
- Challenge publishing and discovery
- Solution submissions and file uploads
- Submission review and grading
- Certificates
- Team and workspace collaboration
- Realtime chat and notifications
- Hiring pipelines
- Payments
- Blog and admin capabilities
- Analytics and leaderboards
- AI-assisted challenge processing

## Backend Conventions

- API routes are mounted under `/api`.
- The main Express setup is in `apps/backend/src/app.ts`.
- Health endpoint: `GET /api/health`
- Frontend origin and credentials are controlled by `FRONTEND_URL` and CORS middleware.
- Use existing controllers, routes, middleware, models, services, and utilities rather than duplicating patterns.
- Preserve Express async error handling and the global error handler.
- Keep authentication and authorization checks in middleware and role guards.
- Use Zod validators for API input validation when implementing or modifying request schemas.
- Do not add hard-coded secrets or API keys.

## Frontend Conventions

- Use Next.js App Router code under `apps/frontend/src/app`.
- Protected route prefixes are configured in `apps/frontend/src/middleware.ts`.
- Authentication currently uses an `accessToken` cookie and `userRole` role cookie.
- Use existing shared UI components and existing API service patterns.
- Keep server and client components explicit in Next.js.
- Use TypeScript types and the shared package where data structures cross package boundaries.

## Shared Code

- Put cross-app types and constants in `packages/shared/src`.
- Backend and frontend dependencies already resolve `@oim/shared`.
- Avoid duplicating API contracts or domain constants in both applications.

## Local Development

Start the entire local stack:

```bash
pnpm dev
```

Start only the frontend:

```bash
pnpm --filter frontend dev
```

Start only the backend:

```bash
pnpm --filter backend dev
```

Current local ports:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`
- MongoDB: `27017`
- Redis: `6379`
- PostgreSQL: `5433` when configured

The custom `dev.js` runner starts available local MongoDB and Redis binaries and launches both applications.

## Environment

Environment variable templates are provided by `.env.example` files. Never include real credentials in source, prompts, logs, or committed files.

The application may require:

- MongoDB connection settings
- Redis connection settings
- JWT secrets
- Frontend and backend URLs
- Cloudinary credentials
- OpenAI credentials
- Email SMTP credentials
- Razorpay credentials
- Stripe credentials

Always use environment variables for service configuration.

## Validation Commands

Run the smallest relevant check first:

```bash
pnpm --filter backend typecheck
pnpm --filter frontend typecheck
pnpm --filter backend build
pnpm --filter frontend build
```

Run monorepo checks:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

For a full local development run:

```bash
pnpm dev
```

## Change Guidelines

1. Inspect the relevant route, controller, model, middleware, and UI files before changing behavior.
2. Make the smallest complete implementation for the requested feature.
3. Preserve existing API response shapes and authentication behavior.
4. Use existing names, formatting, and package conventions.
5. Add or update directly related types and validators.
6. Do not modify unrelated files or reformat unrelated code.
7. Run a targeted typecheck or build after implementation.
8. Report exactly what changed and which validation command was run.
