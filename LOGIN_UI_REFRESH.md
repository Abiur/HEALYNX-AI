# HEALYNX AI login UI refresh

## Updated
- Rebuilt `/login` as a responsive, premium dark clinical sign-in experience.
- Added emerald/cyan visual system, ambient grid/glow effects, animated medical shield illustration, role selector cards, quick demo access, styled credential fields, and responsive registration/action links.
- Kept the existing `/auth/login` API call, session handling, role-based redirect, registration-success query handling, demo credentials, and error messaging.
- Updated `AppShell` so the login page is presented without the regular app sidebar, top navigation header, or breadcrumb, allowing the login experience to use the full viewport.

## Files changed
- `apps/web/app/login/page.tsx`
- `apps/web/app/globals.css`
- `apps/web/components/AppShell.tsx`

## Run locally
From `apps/web`:
```bash
npm install
npm run dev
```
Open `http://localhost:3000/login`.

The dependency installation/build could not be completed in this environment because package installation timed out. Please run `npm run build` locally before deploying.
