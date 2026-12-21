# Privacy Review (Oras)

Notes for the pilot. Confirm with the organization's data protection officer (DPO) before real use.
Applies to the Data Privacy Act of 2012 (Philippines).

## What we collect
- Employee: ID, name, department, schedule, PIN hash (never the PIN itself).
- Device: phone label, device token, approval status.
- Scan: employee, device, kiosk, time, time received, GPS latitude/longitude, distance from office, result, selfie (optional), pose.
- Attendance: computed day rows, requests (leave/OT/correction), corrections (old and new time), blackouts, manual entries.
- Audit log: who did what and when.

## Why
- To record attendance (time in/out) and prove presence at the office.
- To compute the DTR (late, UT, OT, holiday) and cut-off files.
- To review exceptions (far scan, new phone, late sync).

## Who can see
- Employee: own DTR and own requests.
- HR: all records, selfies, flags.
- Manager: later phase (team approvals).
- Selfies: HR only (private bucket). Not public.

## Retention (decide with the DPO)
- Selfies: recommend short retention (example 30-90 days), then delete.
- Location coordinates: keep for the same period or round/limit them.
- Scan and DTR rows: keep as long as employment records need them.
- Audit log and time_edit: keep (never delete edited history).

Optional SQL to delete old selfies (RUN ONLY AFTER THE DPO APPROVES THE PERIOD):
```sql
-- WARNING: deletes data. Decide the retention period first.
-- update scan set selfie_path = null
--  where scanned_at < now() - interval '90 days';
-- delete from storage.objects
--  where bucket_id = 'selfies' and created_at < now() - interval '90 days';
```

## Consent text (draft for the employee form)
"We record your attendance using the office kiosk QR code, your phone, and a short selfie with a pose. We also check that your phone is inside the office area. This is used only for your Daily Time Record and HR approvals. You may ask HR to see or correct your record. Do you agree?"

## Known risks (pilot)
- The prototype policies let an anonymous browser read the `employee` table (including PIN hashes). Tighten before real use: use per-kiosk secret or signed kiosk session.
- Offline PIN entries are checked with cached PIN hashes. For production, sign queued entries with a kiosk secret or local server.
- GPS can be faked. The rotating QR + selfie pose + HR flags are a deterrent, not a guarantee.
- Selfie matching is manual (HR review) in v1. Automatic face matching needs a separate privacy review.
- Free Supabase plan limits: storage and bandwidth. Selfies are the largest data.

## Open questions for the DPO
1. How long do we keep selfies and location?
2. Do employees need a written consent form, or is digital consent enough?
3. Who else may view selfies (HR only? manager?)?
4. Do we need a privacy impact assessment document?
5. What is the process when an employee asks to see or correct their data?
