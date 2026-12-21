# Oras

HR attendance by QR kiosk (prototype).

## Run (prototype)
Open `public/index.html` in a browser, or serve the `public/` folder with any static server.

Example:
- VS Code Live Server: open `public/index.html`
- Python: `python -m http.server` then open `http://localhost:8000/public/`

## Folders
- `public/` - frontend (landing, kiosk, phone, HR)
- `supabase/` - database migrations, policies, functions
- `prototype/` - original single-folder prototype (reference)
- `docs/` - notes/screenshots
- `tests/` - checks

## Setup (Phase 1)
1. Create a Supabase project.
2. Copy `.env.example` to `.env` and fill values.
3. Run SQL in `supabase/migrations/`.

## Setup (Phase 3)
1. Run `supabase/migrations/003_phone_scan.sql` and `supabase/policies/003_policies.sql`.
2. Deploy updated Edge Function: `supabase/functions/verify-scan`.
3. In Supabase Storage, create a bucket named `selfies` (private is fine for prototype).
4. In HR Setup, add an employee with a PIN.
5. Open `public/phone/index.html`: sign in (Employee ID + PIN), register phone, then ask HR to approve it in HR Approvals.
6. After approval, scan kiosk QR (or paste token). Allow location and camera.
7. Check: unapproved phone is blocked; far location is refused with km distance.

## Setup (Phase 4)
1. Run `supabase/migrations/004_pin_offline.sql` and `supabase/policies/005_pin_offline_policies.sql`.
2. Deploy `pin-scan` Edge Function.
3. Open kiosk online once (caches page + employees), then test offline PIN and sync.
4. See `docs/KIOSK_SETUP.md` for the kiosk device checklist.

## Setup (Phase 5)
1. Run `supabase/migrations/005_hr_dashboard.sql` and `supabase/policies/006_hr_dashboard_policies.sql`.
2. Redeploy `verify-scan`.
3. HR Today tab loads live data when signed in; far scans become flags; mark reviewed saves to Supabase.

## Setup (Phase 6)
1. Run `supabase/migrations/006_requests.sql` and `supabase/policies/007_requests_policies.sql`.
2. File a request on the phone, approve it in HR Approvals.
3. Approved corrections show the old time struck through in the DTR.

## Setup (Phase 7)
- DTR is computed from real Supabase records when HR is signed in.
- Excel export gives Summary + DTR sheets (.xlsx).
- Run the formula test with `node tests/dtr.test.js`.
