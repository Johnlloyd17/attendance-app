# Oras: HR Attendance WebApp. Plan and Roadmap

Status: design prototype done, build not started. Last updated: 2026-12-17.

This file is our reference for what we are building, the rules, and the order of work. Words in Tagalog come from the original notes.

## 1. Goal

Employees time in and out by scanning a QR code on an office kiosk with their phone. HR does not chase attendance by hand. At cut-off, the DTR and the Excel file are ready, with Late, Undertime (UT), Overtime (OT) and Holiday already computed.

Non-goals for version 1: payroll computation, biometric hardware, native mobile apps (we use the browser), multi-company billing.

## 2. Who uses it

| Role | Device | What they do |
|---|---|---|
| Employee | Own phone (browser) | Scan the kiosk, take a selfie, see own DTR, file Leave, OT and Correction |
| Kiosk | Tablet or laptop with a browser, fixed in the office | Show a rotating QR, accept PIN entries, show the latest scans |
| Manager | Phone or desktop | Approve Leave, OT and Correction for their team |
| HR | Desktop | Dashboard, flags, approve new phones, approve requests, DTR and Excel |

## 3. Main flows

### 3.1 Time in with QR (normal case)
1. Employee arrives at the office and opens Oras on their phone, then taps Scan.
2. The kiosk shows a QR that changes every 20 seconds.
3. The phone scans the QR. The server checks: the QR is current, the phone is a registered phone, and the phone is inside the office area.
4. If the phone is too far, the scan is refused and the app shows how many kilometers away the phone is.
5. The app asks for a quick selfie with a random pose (for example "turn your head left").
6. The server saves the record. The time recorded is the moment of the scan (step 3), not the moment the selfie finished.
7. The kiosk shows "Maria Santos, Time in, 8:02:14 AM". The first scan of the day is Time in, the next is Time out.

### 3.2 New phone
A new phone cannot time anyone in until HR approves it. The employee taps "Ask HR to approve this phone". HR sees it in Approvals. Meanwhile the employee uses the kiosk PIN.

### 3.3 No phone or weak internet
The employee uses the kiosk PIN: Employee ID, PIN, then the selfie pose. If the kiosk is offline, the record is stored on the kiosk and synced when internet returns. The original scan time is kept.

### 3.4 Queue at the kiosk
The scan time is the record. A queue never makes anyone late, because the time is saved at the scan, not when the person finishes.

### 3.5 Leave, OT, Correction
Filed on the phone. The manager or HR approves or rejects. Approved OT adds to the DTR. An approved Correction replaces the time used for computing, and the old time stays visible, struck through. Old times are never deleted.

### 3.6 Cut-off
When the cut-off date arrives, the DTR for the period is ready: one row per employee per day, with Late, UT, OT and Holiday computed. HR exports it to Excel.

## 4. Rules (decisions we need to keep consistent)

| Topic | Rule | Notes |
|---|---|---|
| QR rotation | New code every 20 seconds | Old codes are rejected. Allow about 5 seconds of grace for slow phones (to confirm). |
| QR content | A signed token: kiosk ID, time, random value | Server checks the signature and age. One scan per token per person. The prototype draws a sample pattern only. |
| Office area | Phone GPS must be inside a circle around the office | Default radius 100 m (to confirm). Show distance in km when outside. |
| Selfie | Random pose each time | Version 1: stored and reviewable by HR. Automatic matching can come later. |
| New phone | HR must approve first | Device is tied to the employee. A phone used by two employees raises a flag. |
| PIN | 4 digits per employee, only at the kiosk | Lock after 5 wrong tries (to confirm). Selfie pose still required. |
| Offline | Kiosk saves PIN records with its own clock | Sync later. Flag records that arrive late or with clock drift. |
| Time source | Server time for QR scans, kiosk time for offline PIN records | The saved time is the scan time. |
| Corrections | Old time is kept, struck through, with who approved and why | Never delete. |
| Flags | Scan from far away, odd hours, same phone for 2 people, pose mismatch, missing time-out, wrong PIN tries, late sync | HR can mark each flag reviewed. |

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
- **Employee phone:** Home, Scan, selfie, success, too-far screen, new-phone-blocked screen, My DTR, Requests (Leave, OT, Correction) with status.
- **HR dashboard:** Today (present, late, absent, on leave, flags, live scans, filter), Approvals (new phones, leave, OT, corrections), DTR and Excel (summary, daily detail with struck-through old times, export).

## 7. Data (first draft)

- `employee` (id, name, department, schedule_id, pin_hash, active)
- `device` (id, employee_id, label, status: pending/approved/revoked, approved_by, approved_at)
- `kiosk` (id, name, latitude, longitude, radius_m, secret)
- `scan` (id, employee_id, device_id or null, kiosk_id, via: qr/pin, scanned_at, received_at, lat, lng, distance_m, result, selfie_path, pose, flags)
- `attendance_day` (employee_id, date, first_in, last_out, status, late_min, ut_min, ot_hours, holiday_type)
- `time_edit` (id, employee_id, date, old_in, old_out, new_in, new_out, reason, requested_by, approved_by)  *rows are never deleted*
- `request` (id, employee_id, type: leave/ot/correction/phone, details, status, decided_by, decided_at)
- `holiday` (date, name, type)
- `schedule` (id, start, end, break, grace_min)
- `audit_log` (who, what, when)

## 8. Security and privacy

- QR is signed, short-lived and single-use, so a photo of it is useless after 20 seconds.
- Location and selfies are personal data. Get consent, collect only what is needed, set a retention period, restrict who can view selfies, and follow the Data Privacy Act of 2012 (Philippines). Confirm details with the organization's data protection officer.
- GPS can be faked on a phone. Mitigation: the rotating QR proves presence at the kiosk, the selfie pose adds a second check, and HR flags unusual patterns. It is a deterrent, not a guarantee.
- PINs are stored hashed. Kiosk sessions are locked to a kiosk device.
- Every approval and edit is written to the audit log.

## 9. Technology decisions

Decided 2026-12-17:

- **Database: PostgreSQL.** The data is relational (employees, devices, scans, daily records, requests, corrections) and the DTR needs sums and joins. A spreadsheet is not a database for this app; it is only the Excel export for HR. MongoDB would work but is not chosen.
- **Backend, prototype and pilot: Supabase** (hosted PostgreSQL with login, file storage for selfies, APIs and live updates). Only a few small server functions are needed: signed rotating QR, office-distance check, DTR computation.
- **Backend, real office deployment: Laravel (PHP) with PostgreSQL** on the office's own server, if the office wants the data kept in-house. The tables in section 7 work with either, so this choice stays open until the pilot ends.
- **Front end:** plain HTML/CSS/JS as in the prototype, installable as a PWA so the kiosk can work offline.
- **QR scanning:** browser camera API with a scanning library. Test on low-end phones.
- **Selfie and pose:** camera capture with a random pose prompt, HR review in v1. Automatic face matching later, after privacy review.
- **Excel export:** server-side library that writes .xlsx. The prototype exports CSV only.

Free PostgreSQL hosting (check current limits before use):

| Host | Notes |
|---|---|
| Supabase | Postgres plus file storage. Free projects pause after about a week of inactivity. |
| Neon | Serverless Postgres. Sleeps when idle and wakes on the first request. |
| Aiven | Small free Postgres plan. |
| Render | Free Postgres expires after a limited time. Testing only. |
| Local PostgreSQL | Free, on your own machine or office server. Best for development. |

Free tiers are fine for the prototype and pilot. For real use, selfies and location are personal data, so use an office server or a paid plan.

## 10. Roadmap

Each phase ends when its acceptance checks pass.

- [x] **Phase 0: Design prototype.** Landing page, kiosk, employee phone, HR dashboard with sample data, this plan.
  - Check: every flow in section 3 can be clicked through.
- [ ] **Phase 1: Foundations.** Pick the stack. Employees, schedules, holidays, HR login, audit log.
  - Check: HR can add an employee and a schedule.
- [ ] **Phase 2: Kiosk and QR.** Kiosk registration, signed rotating QR, office location per kiosk.
  - Check: an old QR is rejected; the QR changes every 20 seconds.
- [ ] **Phase 3: Employee phone.** Login, scan, location check with distance, selfie with random pose, device registration and HR approval.
  - Check: a new phone cannot time in until approved; a phone outside the area is refused with the distance.
- [ ] **Phase 4: PIN and offline.** PIN entry at the kiosk, offline queue, sync, late-sync flag.
  - Check: records made offline sync with their original times.
- [ ] **Phase 5: HR dashboard.** Present, late, absent, on leave, live scans, flags and review.
  - Check: a scan from far away shows up as a flag within a minute.
- [ ] **Phase 6: Requests.** Leave, OT, Correction filed on the phone, manager and HR approval, struck-through history.
  - Check: an approved correction keeps the old time visible.
- [ ] **Phase 7: DTR and Excel.** Daily computation, cut-off summary, .xlsx export.
  - Check: a sample month matches a hand-computed DTR.
- [ ] **Phase 8: Pilot and hardening.** One office, real kiosk, feedback, privacy review, backups.
  - Check: two weeks with no blocking issue.

## 11. Open questions

1. What are the exact schedules, grace period and cut-off dates?
2. Which holidays apply, and how should holiday work appear in the Excel file?
3. Office radius: 100 m, or larger for a big compound?
4. Who is a manager, and can a manager approve their own team only?
5. How long do we keep selfies and location data?
6. Hosting: local server or cloud? What does the kiosk do when the network is down for a long time?
7. Do we need more than one kiosk or office?
8. Language of the app: English only, or English and Filipino?

## 12. About the prototype in this folder

Files: `index.html` (landing), `kiosk.html`, `phone.html`, `hr.html`, `base.css`, `shared.js`, and one CSS and JS file per page.

- It uses sample data and no real server. The QR is a sample pattern, not a scannable code.
- The kiosk, phone and HR pages share requests and scans through the browser's `localStorage`. For the cross-page demo to work, open the pages from the same folder or from a local server, in the same browser.
- Distance, phone status and internet are controlled with the "Prototype controls" panels.
- The Excel export is a CSV file that Excel opens.
- Names, numbers, logos, quotes and blog posts are placeholders.

## 13. Words

- **DTR:** Daily Time Record.
- **UT:** Undertime, leaving before the end of the shift.
- **OT:** Overtime, approved work after the shift.
- **Cut-off:** the date a pay period closes.
