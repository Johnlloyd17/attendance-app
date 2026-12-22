# Oras: HR Attendance WebApp. Plan and Roadmap

Status: Phases 0-10 implemented in code; live pilot pending. Last updated: 2026-12-22.

This file is our reference for what we are building, the rules, and the order of work. Words in Tagalog come from the original notes.

This is the merged plan (PLAN, PLAN_v2 and PLAN_v3 combined). The newest rules win; older notes are kept as background.

## 1. Goal

Employees time in and out by scanning a QR code on an office kiosk with their phone. HR does not chase attendance by hand. At cut-off, the DTR and the Excel file are ready, with Late, Undertime (UT), Overtime (OT) and Holiday already computed.

Non-goals for version 1: payroll computation, biometric hardware, native mobile apps (we use the browser), multi-company billing.

## 2. Who uses it

| Role     | Device                                               | What they do                                                              |
| -------- | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| Employee | Own phone (browser)                                  | Scan the kiosk, take a selfie, see own DTR, file Leave, OT and Correction |
| Kiosk    | Tablet or laptop with a browser, fixed in the office | Show a rotating QR, accept PIN entries, show the latest scans             |
| Manager  | Phone or desktop                                     | Approve Leave, OT and Correction for their team                           |
| HR       | Desktop                                              | Dashboard, flags, approve new phones, approve requests, DTR and Excel     |

## 3. Main flows

### 3.1 Time in with QR (normal case)

1. Employee arrives at the office and opens Oras on their phone, then taps Scan.
2. The kiosk shows a QR that changes every 20 seconds.
3. The phone scans the QR. The server checks: the QR is current, the phone is a registered phone, and the phone is inside the office area.
4. If the phone is too far, the scan is refused. The app shows "You're outside the office area. You're about 16.4 km from [office name]. Time in at the office, or ask your manager if you're on field work today." The field-work option is Phase 10.
5. The app asks for a quick selfie with a random pose (for example "turn your head left").
6. The server saves the record. The time recorded is the moment of the scan (step 3), not the moment the selfie finished.
7. The kiosk shows "Maria Santos, Time in, 8:02:14 AM". The first scan of the day is Time in, the next is Time out.

### 3.2 New phone

A new phone cannot time anyone in until HR approves it. The employee taps "Ask HR to approve this phone". HR sees it in Approvals. Meanwhile the employee uses the kiosk PIN.

### 3.3 No phone or weak internet

The employee uses the kiosk PIN: Employee ID, PIN, then the selfie pose. If the kiosk is offline, the record is stored on the kiosk and synced when internet returns. The original scan time is kept. See section 9 (Offline and sync) for how.

### 3.4 Queue at the kiosk

The scan time is the record. A queue never makes anyone late, because the time is saved at the scan, not when the person finishes.

### 3.5 Leave, OT, Correction

Filed on the phone. The manager or HR approves or rejects. Approved OT adds to the DTR. An approved Correction replaces the time used for computing, and the old time stays visible, struck through. Old times are never deleted.

### 3.6 Cut-off

When the cut-off date arrives, the DTR for the period is ready: one row per employee per day, with Late, UT, OT and Holiday computed. HR exports it to Excel.

### 3.7 Blackout or kiosk down

If the kiosk is off (blackout, broken device), nobody can time in. The fallback is a paper logbook at the guard or HR desk. Afterwards HR enters the times as a Correction (or manual entry) with the reason "blackout", so the record shows who entered it and why. If the whole office is dark for the day, HR marks the day as a blackout so nobody becomes Late or Absent for it.

## 4. Rules (decisions we need to keep consistent)

| Topic           | Rule                                                                                                                | Notes                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| QR rotation     | New code every 20 seconds                                                                                           | Old codes are rejected. Allow about 5 seconds of grace for slow phones (to confirm). |
| QR content      | A signed token: kiosk ID, time, random value                                                                        | Server checks the signature and age. One scan per token per person.                  |
| Office area     | Phone GPS must be inside a circle around the office                                                                 | Default radius 100 m (to confirm). Show distance in km when outside.                 |
| Selfie          | Random pose each time                                                                                               | Version 1: stored and reviewable by HR. Automatic matching can come later.           |
| New phone       | HR must approve first                                                                                               | Device is tied to the employee. A phone used by two employees raises a flag.         |
| PIN             | 4 digits per employee, only at the kiosk                                                                            | Lock after 5 wrong tries (to confirm). Selfie pose still required.                   |
| Offline         | Kiosk saves PIN records with its own clock                                                                          | Sync later. Flag records that arrive late or with clock drift.                       |
| Time source     | Server time for QR scans, kiosk time for offline PIN records                                                        | The saved time is the scan time.                                                     |
| Corrections     | Old time is kept, struck through, with who approved and why                                                         | Never delete.                                                                        |
| Outside message | Show the distance in km, the office name, and what to do next                                                       | Wording in section 3.1. Field-work request is Phase 10.                              |
| Blackout        | HR can mark a day or period as "kiosk down"                                                                         | Late and Absent are not counted for that period.                                     |
| Flags           | Scan from far away, odd hours, same phone for 2 people, pose mismatch, missing time-out, wrong PIN tries, late sync | HR can mark each flag reviewed.                                                      |

## 5. DTR computation (version 1 defaults, confirm with HR)

Default schedule: 8:00 AM to 5:00 PM, 1 hour break. Grace period: 0 minutes (configurable per schedule).

- **Late (minutes)** = time in minus 8:00 AM, if positive.
- **Undertime, UT (minutes)** = 5:00 PM minus time out, if positive.
- **Overtime, OT (hours)** = only hours with an approved OT request. Clocking out late alone does not create OT.
- **Absent** = a working day with no record, no approved leave, and not a holiday.
- **On leave** = a working day covered by approved leave.
- **Holiday** = a holiday with no work is shown as Holiday. A holiday with work is shown as Holiday work. Pay multipliers for Regular and Special holidays are a payroll matter; the DTR shows the days and the holiday type, and we confirm the rules with HR before payroll is built.
- **Corrections** change the time used for Late and UT. The old time stays in the record.

Cut-off periods: 1st to 15th, and 16th to end of month (to confirm).

## 6. Screens

- **Landing page:** what Oras is, comparison with a logbook, features, download, blog, footer. Marketing only.
- **Kiosk:** clock, rotating QR with a 20-second ring, latest scans with result, PIN button, offline indicator, waiting-to-sync count.
- **Employee phone:** Home, Scan, selfie, success, too-far screen, new-phone-blocked screen, My DTR, Requests (Leave, OT, Correction, Field work) with status.
- **HR dashboard:** Today (present, late, absent, on leave, flags, live scans, filter), Approvals (new phones, leave, OT, corrections, field work), DTR and Excel (summary, daily detail with struck-through old times, export), Blackout, Settings (connection, schedules, employees, kiosk, lists).

## 7. Data (first draft)

- `employee` (id, name, department, schedule_id, pin_hash, active)
- `device` (id, employee_id, label, status: pending/approved/revoked, approved_by, approved_at)
- `kiosk` (id, name, latitude, longitude, radius_m, secret, active)
- `kiosk_pairing` (id, kiosk_id, code_hash, expires_at, used_at, attempts, created_by)
- `scan` (id, employee_id, device_id or null, kiosk_id, via: qr/pin, scanned_at, received_at, lat, lng, distance_m, result, selfie_path, pose, flags, client_ref, clock_offset_ms, reviewed_at, reviewed_by)
- `attendance_day` (employee_id, date, first_in, last_out, status, late_min, ut_min, ot_hours, holiday_type) - computed from scans for now
- `time_edit` (id, employee_id, day, old_in, old_out, new_in, new_out, reason, requested_by, approved_by) - rows are never deleted
- `request` (id, employee_id, type: leave/ot/correction/phone/field, date_from, date_to, detail, hours, new_in, new_out, status, decided_by, decided_at)
- `holiday` (day, name, type)
- `schedule` (id, name, start_time, end_time, break_minutes, grace_min)
- `blackout` (id, from_day, to_day, reason, created_by)
- `manual_entry` (id, employee_id, day, time_in, time_out, reason, entered_by)
- `pin_attempt` (kiosk_id, employee_id, fails, last_try)
- `audit_log` (who, what, when)

## 8. Security and privacy

- QR is signed, short-lived and single-use, so a photo of it is useless after 20 seconds.
- Location and selfies are personal data. Get consent, collect only what is needed, set a retention period, restrict who can view selfies, and follow the Data Privacy Act of 2012 (Philippines). Confirm details with the organization's data protection officer. See `docs/PRIVACY.md`.
- GPS can be faked on a phone. Mitigation: the rotating QR proves presence at the kiosk, the selfie pose adds a second check, and HR flags unusual patterns. It is a deterrent, not a guarantee.
- PINs are stored hashed. Kiosk sessions are locked to a kiosk device (pairing code).
- Every approval and edit is written to the audit log.
- Known pilot risk: the prototype policies let an anonymous browser read the employee table (with PIN hashes). Tighten before real use.

## 9. Technology decisions

Decided 2026-12-21:

- **Database and backend: Supabase** (hosted PostgreSQL with login, file storage for selfies, APIs and live updates). Only a few small server functions are needed: signed rotating QR, office-distance check, DTR computation. The tables in section 7 are PostgreSQL tables.
- **Not used:** a spreadsheet as the database (it is only the Excel export), and MongoDB (works, but our data is relational).
- **Later option:** Laravel (PHP) with PostgreSQL on an office server, only if the office needs the data kept in-house. Decide after the pilot.
- **Front end:** plain HTML/CSS/JS as in the prototype, installable as a PWA.
- **QR scanning:** browser camera API with a scanning library. Test on low-end phones.
- **Selfie and pose:** camera capture with a random pose prompt, HR review in v1. Automatic face matching later, after privacy review.
- **Excel export:** a library that writes real .xlsx files (Summary + DTR sheets in the HR page).

Supabase free plan notes (check current limits before use): free projects pause after about a week of inactivity, and storage and bandwidth are limited. Fine for the prototype and pilot. For real use, selfies and location are personal data, so use a paid plan or an office server.

### Background (older notes, 2026-12-17)

The first draft compared free PostgreSQL hosts:

| Host             | Notes                                                                             |
| ---------------- | --------------------------------------------------------------------------------- |
| Supabase         | Postgres plus file storage. Free projects pause after about a week of inactivity. |
| Neon             | Serverless Postgres. Sleeps when idle and wakes on the first request.             |
| Aiven            | Small free Postgres plan.                                                         |
| Render           | Free Postgres expires after a limited time. Testing only.                         |
| Local PostgreSQL | Free, on your own machine or office server. Best for development.                 |

The stack decision then was: PostgreSQL as the database; Supabase for the prototype and pilot; Laravel with PostgreSQL on an office server for a real office deployment, if the office wants the data kept in-house. The 2026-12-21 decision above is the current one.

### Offline and sync (kiosk)

- **Storage:** IndexedDB in the kiosk browser, which holds a queue of PIN entries and their selfies. localStorage is not used because it is small and cannot hold selfies.
- **Works offline:** a service worker caches the kiosk page so it opens without internet. While offline the kiosk accepts PIN only (the QR cannot be checked without the server).
- **Queue entry fields:** unique ID, employee ID, original scan time, kiosk ID, selfie, pose, clock offset last seen from the server.
- **Sync:** when internet returns (and by retry every 30 seconds) the kiosk sends the oldest entries first. An entry is deleted from the kiosk only after Supabase confirms it. The unique ID means a retry never creates a duplicate. Selfies upload to Supabase Storage after the records.
- **Flags for HR:** late-synced entries, clock drift, and entries unsynced for more than about 30 minutes.
- **Closing the browser or turning off the device does not delete IndexedDB data.** Data is lost only if site data is cleared, the browser is set to clear data on exit, it is a private window, or the disk is nearly full.
- **Protections:** ask the browser for persistent storage (`navigator.storage.persist()`); show "N waiting to sync" on the kiosk; allow HR to export a log of the queue; HR can add a Correction if an entry is ever lost.
- **Cons of persistent storage:** the browser may refuse it (Firefox asks the user), it does not stop manual clearing, and our data is never freed automatically, so we delete synced entries ourselves.
- **If the pilot shows real data loss:** add a small local server in the office that the kiosk sends entries to over the office network, which syncs to Supabase later.

### Kiosk setup checklist

- One dedicated device. A tablet is better than a desktop because its battery survives short blackouts.
- A desktop needs a small UPS for the PC, the monitor and the router.
- Chrome or Edge, installed as an app, opening Oras full-screen automatically when the device turns on. Screen never sleeps.
- No private mode. "Clear data on exit" turned off. Enough free disk space.
- On during office hours: before the first shift until after the last time-out.
- HR does not need to keep the dashboard open. Data and flags wait in Supabase.
- Backup for blackouts: paper logbook, then HR Correction or manual entry (section 3.7).

## 10. Roadmap

Each phase ends when its acceptance checks pass.

- [x] **Phase 0: Design prototype.** Landing page, kiosk, employee phone, HR dashboard with sample data, this plan.
  - Check: every flow in section 3 can be clicked through.
- [x] **Phase 1: Foundations.** Set up Supabase. Employees, schedules, holidays, HR login, audit log.
  - Check: HR can add an employee and a schedule.
- [x] **Phase 2: Kiosk and QR.** Kiosk registration, signed rotating QR, office location per kiosk.
  - Check: an old QR is rejected; the QR changes every 20 seconds.
- [x] **Phase 3: Employee phone.** Login, scan, location check with distance, selfie with random pose, device registration and HR approval.
  - Check: a new phone cannot time in until approved; a phone outside the area is refused with the distance.
- [x] **Phase 4: PIN and offline.** PIN entry at the kiosk, IndexedDB offline queue, sync without duplicates, late-sync flag, persistent storage, kiosk setup checklist.
  - Check: records made offline sync with their original times.
- [x] **Phase 5: HR dashboard.** Present, late, absent, on leave, live scans, flags and review.
  - Check: a scan from far away shows up as a flag within a minute.
- [x] **Phase 6: Requests.** Leave, OT, Correction filed on the phone, manager and HR approval, struck-through history.
  - Check: an approved correction keeps the old time visible.
- [x] **Phase 7: DTR and Excel.** Daily computation, cut-off summary, .xlsx export.
  - Check: a sample month matches a hand-computed DTR.
- [x] **Phase 8: Blackout fallback.** HR "mark blackout / kiosk down" for a day or period, manual entry with reason, paper-log procedure.
  - Check: a marked blackout day shows no Late or Absent, and manual entries show who entered them.
- [x] **Phase 9: Pilot and hardening.** One office, real kiosk, feedback, privacy review, backups.
  - Check: two weeks with no blocking issue.
- [x] **Phase 10: Field work (after the pilot).** On the "You're outside the office area" screen, add "I'm on field work today". The employee files a Field work request, the manager approves, and approved field work lets the employee time in from outside the area with a flag and their location saved. The km distance message already exists from Phase 3.
  - Check: a field-work scan is accepted only with an approved request for that day.

Note: phases are marked when implemented in the project. Live checks (especially the Phase 9 two-week pilot) still run with the real office, kiosk and employees.

## 11. Open questions

1. What are the exact schedules, grace period and cut-off dates?
2. Which holidays apply, and how should holiday work appear in the Excel file?
3. Office radius: 100 m, or larger for a big compound?
4. Who is a manager, and can a manager approve their own team only?
5. How long do we keep selfies and location data?
6. Hosting: local server or cloud? What does the kiosk do when the network is down for a long time?
7. Do we need more than one kiosk or office?
8. Language of the app: English only, or English and Filipino?
9. Field work: who approves it, and may it be requested for several days at once?
10. Blackout: who may mark a blackout, and is the paper logbook accepted as proof?

## 12. About the prototype in this folder

Current structure:

- `public/` - the working app (landing, `kiosk/`, `phone/`, `hr/`, `shared/`).
- `prototype/` - the first single-folder prototype, kept for reference.
- `supabase/` - migrations, policies, edge functions.
- `docs/` - setup, privacy, backup, pilot and kiosk notes.
- `tests/` - DTR formula test.

- It uses sample data as fallback and Supabase when configured.
- The kiosk, phone and HR pages share prototype requests and scans through the browser's `localStorage` (the real data is in Supabase).
- Distance, phone status and internet are controlled with the "Prototype controls" panels.
- The Excel export is a real .xlsx file (Summary + DTR sheets).
- Names, numbers, logos, quotes and blog posts are placeholders.

## 13. Words

- **DTR:** Daily Time Record.
- **UT:** Undertime, leaving before the end of the shift.
- **OT:** Overtime, approved work after the shift.
- **Cut-off:** the date a pay period closes.
