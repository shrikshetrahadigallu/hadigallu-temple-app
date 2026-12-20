# Hadigallu Temple App

ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು — seva booking, register, receipts.

- Database: `supabase/schema.sql` (run once in Supabase SQL Editor)
- Supabase connection: `public/config.js` (Project URL + publishable/anon key only — never the service_role key)
- Setup guide (Kannada): `SETUP-Kannada.md`

## Cloudflare Pages (connected to this GitHub repo)
- Framework preset: **None** (or Vite)
- Build command: `npm run build`
- Build output directory: `dist`
- Every push to `main` deploys automatically.

## Local
`npm install` → `npm run dev`

## Lekka Pustaka (`public/lekka/`)
Daily accounts, workers and construction register, admin login only. Plain HTML/JS, no build step; opens at `/lekka/` (`/kelsa/` forwards there)
and at the root of `lekkapustaka.shrikshetrahadigallu.com` (redirect in `index.html`).
Data: table `kelsa_docs` (`supabase/migrations/2026-12-20_kelsa_lekka.sql`). `supabase.js` is a copy of supabase-js's UMD build.
