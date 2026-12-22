# Supabase Step-by-Step (This Project)

This guide is for this Oras project folder.
Use this with the files in this repo.

## 1) Create Supabase project

1. Go to https://supabase.com and sign in.
2. Click **New project**.
3. Fill:
   - Name: `oras-hr` (or any name)
   - Database password: generate and save it
   - Region: closest to you
4. Click **Create new project** and wait until ready.

## 2) Get URL and Publishable key

1. Open your project dashboard.
2. Go to **Settings > API Keys**.
   - Direct link (your project): `https://supabase.com/dashboard/project/okcoiajnwrifksqjpwgo/settings/api-keys`
3. Copy:
   - **Project URL** (example: `https://okcoiajnwrifksqjpwgo.supabase.co`)
   - **Publishable key** (`sb_publishable_...`)

Do NOT use the **Secret key** (`sb_secret_...`) in frontend files.

## 3) Put keys in app config

1. Open `public/shared/config.js`.
2. Set:

```js
window.ORAS_CONFIG = {
  SUPABASE_URL: "https://okcoiajnwrifksqjpwgo.supabase.co",
  SUPABASE_ANON_KEY: "PASTE_PUBLISHABLE_KEY_HERE",
};
```

3. Save file.

## 4) Run SQL files (in order)

1. In Supabase dashboard, open **SQL Editor**.
2. Run these files one by one (copy file content, paste, Run):

Phase 1
1. `supabase/migrations/001_init.sql`
2. `supabase/policies/001_policies.sql`
3. `supabase/seed.sql` (optional)

Phase 2
4. `supabase/migrations/002_kiosk_qr.sql`
5. `supabase/policies/002_policies.sql`

Phase 3
6. `supabase/migrations/003_phone_scan.sql`
7. `supabase/policies/003_policies.sql`
8. `supabase/policies/004_delete_policies.sql` (only if you will use Clear local + Supabase data button)

## 5) Create HR login user (Dashboard, not in app)

This is done in Supabase dashboard.

1. Open **Authentication > Users**.
   - Direct link: `https://supabase.com/dashboard/project/okcoiajnwrifksqjpwgo/auth/users`
2. Click **Add user** > **Create new user**.
3. Enter HR email and password.
4. Turn ON **Auto Confirm User** (if shown).
5. Click **Create user**.

You will use this email/password in the HR page **Setup** tab.

## 6) Create Storage bucket (for selfies)

1. Open **Storage** in Supabase.
2. Click **New bucket**.
3. Name: `selfies`
4. Create bucket. (For prototype testing, Public is easier. Private is better later.)

## 7) Deploy Edge Functions (Phase 2/3)

Open terminal in project folder:

```powershell
cd "d:\Caban 2026\DICT Projects\Attendance App"
npx supabase login
npx supabase link --project-ref okcoiajnwrifksqjpwgo
npx supabase functions deploy qr-token
npx supabase functions deploy verify-scan
```

Notes:
- You need Node.js/npm installed.
- If CLI is not installed, install it first (see Supabase CLI docs).
- Deploy after you paste the function code in this repo (already done).

## 8) Run the app locally

1. In project folder run:
```powershell
python -m http.server 8000
```
2. Open:
- HR: `http://localhost:8000/public/hr/hr.html`
- Kiosk: `http://localhost:8000/public/kiosk/index.html?kiosk=K1`
- Phone: `http://localhost:8000/public/phone/index.html`

## 9) Manual test (Phase 1-3)

### Phase 1 (Foundations)
1. Open HR page > **Setup** tab.
2. Sign in using the HR user you created in Supabase Authentication.
3. Add a schedule (example `SCH-1`, `08:00` to `17:00`).
4. Add an employee (example `E001`, with PIN `1234`).
5. Pass: schedule and employee appear in lists.

### Phase 2 (Kiosk + QR)
1. In HR Setup, add kiosk (example `K1`, lat/lng, radius `100`).
2. Open kiosk URL with `?kiosk=K1`.
3. Pass: QR changes every 20 seconds.
4. Click **Verify current token** -> accepted.
5. Wait for QR to change, click **Verify old token** -> rejected/expired.

### Phase 3 (Employee phone)
1. Open phone page and sign in (Employee ID + PIN).
2. Tap **Ask HR to approve this phone**.
3. In HR > Approvals, approve the device.
4. Back on phone, check status, open Scan, scan QR (allow camera/location).
5. Pass: time in recorded + selfie step.
6. Set phone control to **Pretend 16.4 km away** and scan.
7. Pass: shows outside office area with km and does not record.
8. Try unapproved phone.
9. Pass: blocked until HR approves.

## 10) If something fails

Send this:
- Step number
- Exact error message
- Screenshot (if possible)

## Phase 4 setup (PIN and offline)

1. Run `supabase/migrations/004_pin_offline.sql`.
2. Run `supabase/policies/005_pin_offline_policies.sql`.
3. Deploy the new function:
   ```powershell
   npx supabase functions deploy pin-scan
   ```
4. Open the kiosk page once while online (it caches the employee list and the page).
5. Test offline:
   - Click "Switch internet off" on the kiosk.
   - Use PIN (employee ID + PIN + selfie pose).
   - Check "N waiting to sync" appears.
   - Click "Switch internet on".
   - Check it syncs, and the time kept is the original scan time (not the sync time).
6. In HR, check `scan` rows: late-sync / clock-drift / offline-sync flags.

Kiosk checklist: see `docs/KIOSK_SETUP.md`.

## Phase 5 setup (HR dashboard)

1. Run `supabase/migrations/005_hr_dashboard.sql`.
2. Run `supabase/policies/006_hr_dashboard_policies.sql`.
3. Redeploy `verify-scan` (it now saves refused attempts as flags):
   ```powershell
   npx supabase functions deploy verify-scan
   ```
4. Sign in to HR, open Today tab. It loads real employees and today scans.
5. Test a far scan (phone prototype control: "Pretend 16.4 km away").
6. Check the far scan appears as a flag within a minute (auto-refresh every 30s), then click "Mark reviewed".

## Phase 6 setup (Requests)

1. Run `supabase/migrations/006_requests.sql`.
2. Run `supabase/policies/007_requests_policies.sql`.
3. On the phone, open Requests and file a Correction (new time in/out).
4. In HR, open Approvals and approve it.
5. Check the DTR daily record: the old time is struck through, the new time is used, and it shows "Approved by ...".
6. The `time_edit` table keeps the history; rows cannot be updated or deleted.

## Phase 7 setup (DTR and Excel)

No new SQL is needed. The DTR is computed from scans, schedules, holidays, approved requests and time_edit rows.

1. Sign in to HR (Supabase must be connected).
2. Open DTR and Excel, pick a cut-off (1-15 or 16-end).
3. Check the summary and the daily detail (old times struck through after a correction).
4. Click "Export Excel (.xlsx)" - it downloads Summary + DTR sheets.
5. Run the formula test:
   ```powershell
   node tests/dtr.test.js
   ```
   It checks a hand-computed sample month (late, UT, absent, leave, OT, correction).

## Phase 8 setup (Blackout fallback)

1. Run `supabase/migrations/007_blackout.sql`.
2. Run `supabase/policies/008_blackout_policies.sql`.
3. HR > Blackout:
   - Mark a day as blackout (first day = last day, reason).
   - Add a manual entry for an employee on a past working day.
4. Check in DTR: the blackout day shows "Blackout" with no Late and no Absent.
5. Check the manual entry list: it shows "Entered by HR" (email).
6. Paper-log procedure: see `docs/BLACKOUT_PROCEDURE.md`.

## Phase 9 setup (Pilot and hardening)

1. Run `supabase/migrations/008_hardening.sql` (storage policies for the `selfies` bucket; the bucket must exist).
2. Read `docs/PRIVACY.md` and agree the retention period with the DPO.
3. Do one backup and one test restore (`docs/BACKUP.md`).
4. Follow `docs/PILOT_CHECKLIST.md` for the two-week pilot.
5. Pilot passes when there is no open blocking issue.

Note: the pilot is real-world work (office, kiosk, employees). This repo gives the checklist and tools.

## Phase 10 setup (Field work)

1. Run `supabase/migrations/009_field_work.sql`.
2. Redeploy `verify-scan`:
   ```powershell
   npx supabase functions deploy verify-scan
   ```
3. On the phone, scan from outside the area (or use the "Pretend 16.4 km away" control).
4. Click "I'm on field work today" on the too-far screen.
5. In HR > Approvals, approve the Field work request.
6. Scan again from outside: it is accepted, with a field_work flag and saved location.
7. Check: without an approved request for that day, the scan is still refused.

## Kiosk CRUD setup

1. Run `supabase/migrations/20261222000001_kiosk_crud_delete.sql` (adds the HR delete policy for kiosk).
2. In HR > Settings > Kiosk:
   - Add a kiosk.
   - Search by ID or name; filter Active/Inactive.
   - Edit a kiosk and save.
   - Deactivate/Activate it (inactive kiosk cannot get a QR).
   - Delete it (confirm dialog).
   - Pairing code still works per row.
