# Pilot Checklist (one office)

Goal: two weeks with no blocking issue.

## Before the pilot
- [ ] Supabase project + all migrations/policies run (Phase 1-8).
- [ ] Edge Functions deployed: qr-token, verify-scan, pin-scan.
- [ ] HR user created; HR can sign in.
- [ ] Employees added with PIN and schedule.
- [ ] Kiosk registered (lat/lng/radius checked with a phone at the office).
- [ ] Kiosk device set up (see docs/KIOSK_SETUP.md).
- [ ] Selfies bucket created; storage policies applied (008_hardening.sql).
- [ ] Privacy review with the DPO (docs/PRIVACY.md); consent text approved.
- [ ] Backup tested once (docs/BACKUP.md).
- [ ] Paper logbook ready (docs/BLACKOUT_PROCEDURE.md).
- [ ] 2-3 pilot employees agree to test first.

## Day 1
- [ ] Employee scans QR -> time in.
- [ ] Employee scans again -> time out.
- [ ] New phone -> blocked -> HR approves -> scan works.
- [ ] Far scan -> refused with km -> HR sees the flag.
- [ ] Kiosk PIN -> recorded.
- [ ] Kiosk offline PIN -> syncs with the original time.

## Every day (2 weeks)
- [ ] Kiosk pending count is 0 (or explain why).
- [ ] HR Today: check flags and mark reviewed.
- [ ] Any wrong DTR row? Write it in the log below.
- [ ] Backup done weekly.

## Issue log
| Date | Who | What happened | Severity | Fixed? |
| ---- | --- | ------------- | -------- | ------ |
|      |     |               |          |        |

Severity:
- **Blocking**: cannot time in/out, data lost, wrong DTR, privacy leak.
- **Medium**: slow, confusing, needs a workaround.
- **Low**: look, wording.

## Pilot exit (go/no-go)
- [ ] 2 weeks done.
- [ ] No open blocking issue.
- [ ] DTR matches the hand-check for at least one full cut-off.
- [ ] Backup + restore tested.
- [ ] Privacy items decided.
- [ ] Feedback list written for the next fixes.
