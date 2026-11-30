# Tỉnh Táo — source
Specification lives in `../docs/05-deliver/` (PRD `12-prd.md`, build pack `build-pack/`). The contract `build-pack/openapi.yaml` and `schema.sql` are authoritative; changes go through `../docs/_decisions.md`.
- Backend: `supabase/functions/api` (Deno + Hono), migrations in `supabase/migrations`.
- Frontend: `frontend` (Vite + React + TS + Tailwind); API types are generated: `npm run gen:api`.
- Tests: `frontend/e2e` (Playwright + axe), `tests/api.test.ts` (Deno), `eval/` (AI accuracy).
