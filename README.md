# CourseWise

Course-planning and add/drop assistant for Al Akhawayn University (AUI) students, with **Bouma**, an AI study assistant.

- **Live app:** https://coursewise-aui.netlify.app
- **Demo account:** `y.amrani@aui.ma` / `coursewise` (or create an account with any `@aui.ma` email)

## Features

- Sign up and sign in (only `@aui.ma` emails), profile and password management, account deletion
- Dashboard with registration status, credits, deadline and notifications
- Course explorer: search and filter the Spring 2027 catalog (27 courses), seats, prerequisites
- Schedule builder: several draft plans, weekly calendar, conflict detection, alternative sections
- Add/drop: official registration checked on the server (deadline, seats, prerequisites, 12–18 credits, time conflicts)
- Degree progress and a watchlist for full courses
- **Bouma**, the AI assistant: answers from the student's own data, gives study advice, stays on academic topics

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Backend | Supabase: PostgreSQL with row-level security, Auth, PL/pgSQL functions, Edge Functions (Deno) |
| AI | Google Gemini (Flash-Lite, with fallback models) via the `chat` Edge Function |
| Hosting | Netlify (static site), Supabase (database, auth, AI function) |

## Project structure

```
src/                 React app
  pages/             one file per screen (Dashboard, Explorer, ScheduleBuilder, AddDrop, Assistant, ...)
  store.tsx          app state (useReducer) and per-user persistence
  supabase.ts        Supabase client
  cloud.ts, auth.ts  data access and authentication
  data.ts            term settings, scheduling helpers, local-mode sample catalog
server/chat.ts       AI system prompt, validation, rate limiting, Gemini call (shared by all AI endpoints)
supabase/
  migrations/        database schema, row-level security, registration function, seed data
  functions/chat/    Edge Function that serves Bouma in production
netlify/, api/       optional serverless wrappers for /api/chat (local or non-Supabase deployments)
```

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:8443
```

`.env.local`:

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`: cloud mode (Supabase). Without them the app runs in local demo mode, with data stored in the browser.
- `GEMINI_API_KEY`: AI in local development through `/api/chat` (free key: https://aistudio.google.com/apikey).

Never commit `.env.local`.

## Backend setup (Supabase)

1. Create a Supabase project and run the files in `supabase/migrations/` in order (SQL editor or `supabase db push`).
2. Deploy the AI function: `supabase functions deploy chat`, then add the secret `GEMINI_API_KEY` under Edge Functions → Secrets.

Security model:

- Students read only their own profile, plans and registration (row-level security); they can edit only their name and phone.
- Registration goes only through `confirm_registration`, which re-checks every rule and updates seat counts in one transaction.
- The Gemini key is stored as a Supabase secret and never reaches the browser; the AI function requires a signed-in user and limits each student to 15 questions per minute.

## AI assistant (Bouma)

With each question, the app sends the student's profile, official registration, draft plan and the catalog as context. The system prompt in `server/chat.ts` keeps Bouma on academic topics, forbids invented facts and graded work, and keeps answers short and professional. If the AI service is unreachable, the app answers with a built-in rule-based planner ("Basic mode").

## Deploy

- **Website (Netlify):** `npm run build`, then publish `dist/` (it includes `_redirects` for client-side routing). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at build time.
- **Backend:** see Backend setup above.

## Tests

During development the app was checked with Playwright end-to-end scripts (sign-up and sign-in, plan creation and deletion, conflict detection, notifications, registration and the assistant, in local and cloud mode) and SQL tests of the registration rules and row-level security.
