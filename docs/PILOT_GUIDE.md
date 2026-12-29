# Open Innovation Marketplace (OIM) — Phase 1 College Pilot Guide

Target pilot scope: **20–30 students** (across multiple colleges), **3–5 genuine technical challenges**, and **2–3 authorized reviewers**.

> **Branding Rule:** Do not publish challenges using a college, university, or company name without explicit permission from an authorized representative.

---

## 1. Student Onboarding Instructions

1. Visit `/register` and select **Student / Innovator**.
2. Sign up with your full name and a valid **personal Gmail or college email** (password min 8 characters).
3. Complete your profile at `/dashboard/edit-profile`:
   - College / University
   - Degree & Branch
   - Graduation Year
   - Technical Skills
   - GitHub, LinkedIn, and Portfolio URL
4. Verify your email if SMTP verification is enabled in production (use `POST /api/auth/resend-verification` if missed).
5. Browse active challenges at `/challenges` (filter by category, difficulty, skills, or search).
6. Submit your project at `/challenges/<slug>/submit` before the deadline:
   - Project title, **Problem Understanding**, **Proposed Solution**, and Summary
   - Technologies used
   - GitHub repository URL, optional Live Demo URL & Video URL
   - Optional supporting attachments (PDF, MP4/WebM/MOV, ZIP — max 20 MB each)
7. View status, edit before the deadline, and read reviewer scores/feedback at `/submissions/<submissionId>`.

---

## 2. Organizer Instructions

1. Register at `/register` as **Organizer / Company** with your authorized organization details.
2. Open `/company/dashboard` → **Create Challenge**.
3. Fill in Title, Category (Full-Stack, AI/ML, Cybersecurity, Data Science, Cloud/DevOps, Mobile, IoT/Embedded), Participation Mode (`individual`, `team`, or `both`), Eligibility, Problem Statement, Description, Expected Outcome, Technologies, Timeline (start date < deadline), and Save as Draft or Publish.
4. Assign **2–3 authorized reviewers** from `/company/dashboard` → **Review Submissions** → enter reviewer account email(s) → **Save Reviewers**.
5. Monitor **Published Challenges**, **Total Submissions**, **Pending Reviews**, **Shortlisted Projects**, and **Completed Evaluations** directly from `/company/dashboard`.
6. When the deadline passes, click **Close** to stop new submissions and move the challenge to `review`.

---

## 3. Authorized Reviewer Workflow

1. Sign in with the reviewer account whose email was assigned by the organizer.
2. Open the challenge submissions list (`/api/challenges/my/assigned-reviews` or organizer-shared review URL).
3. Review the student's **Problem Understanding**, **Proposed Solution**, GitHub repository, live demo, video, and documentation.
4. Score all **5 Phase 1 rubric criteria** (0–100 each):
   - **Problem Understanding:** 20%
   - **Technical Implementation:** 25%
   - **Innovation:** 20%
   - **Usability and Testing:** 15%
   - **Documentation and Demo:** 20%
   - **Total:** 100%
5. Provide constructive written feedback explaining strengths and concrete improvement suggestions.
6. Every re-evaluation automatically preserves the previous score and feedback in `history[]` and logs an audit trail entry.
7. Update submission status (`submitted` → `underReview` → `shortlisted` / `rejected` / `winner`). Human reviewers hold final decision-making authority; any optional AI feedback is strictly advisory.

---

## 4. Support & Incident Process

- **Technical issues / bug reports:** Submit via [GitHub Issues](https://github.com/shivamrokade6411/Open-Innovation-Marketplace/issues) with reproduction steps (never include passwords, cookies, or secrets).
- **Challenge questions:** Students can message organizers directly via `/messages`.
- **Policy references:** `/privacy` (Privacy Policy) and `/terms` (Terms, IP Ownership, and Submission Visibility Rules).

---

## 5. Pre-Pilot Deployment Checklist

- [ ] Move all backend-only secrets out of `apps/frontend/.env` into `apps/backend/.env` / Render environment variables.
- [ ] Verify Render env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET` (32+ chars), `JWT_REFRESH_SECRET` (32+ chars), `FRONTEND_URL=https://open-innovation-marketplace.vercel.app`, `COOKIE_SAME_SITE=lax` (or `none` if calling Render directly cross-site).
- [ ] Verify Vercel env vars: `NEXT_PUBLIC_BACKEND_URL=https://oim-backend.onrender.com` (no secrets).
- [ ] Sync MongoDB indexes: `pnpm --filter backend create-indexes`.
- [ ] Provision admin account securely: `ADMIN_NAME=... ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter backend create-admin`.
- [ ] Run the full 10-step acceptance workflow against a dedicated test/staging database before inviting pilot students.
