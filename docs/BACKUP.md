# Backup and Restore

## What to back up
1. Supabase database (all tables).
2. The `selfies` storage bucket (files).
3. Your local config (`public/shared/config.js`) - keep it in a password manager, not Git.

## How often
- Before any migration or "Clear data" action.
- Every week during the pilot.
- Before cut-off export.

## Backup options

### A. Dashboard backups
- Supabase Dashboard > Database > Backups.
- Paid plans have daily backups. The free plan may have none, so use B and C too.
- Restore is done from the same page (check the current Supabase docs).

### B. JSON export (from the app)
1. Sign in to HR.
2. Settings > "Download Supabase backup (JSON)" (inside the Clear dialog) or Export tools.
3. Save the file with the date in the name.

### C. pg_dump (full database)
```powershell
pg_dump "postgresql://postgres:YOUR_DB_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres" -f "oras-backup-2026-12-21.sql"
```
- Needs the database password (Part 1 of the setup).
- Restore into a test project first:
```powershell
psql "postgresql://postgres:PASSWORD@db.TEST_REF.supabase.co:5432/postgres" -f "oras-backup-2026-12-21.sql"
```

### D. Selfies bucket
- Supabase Dashboard > Storage > selfies, or use the Supabase CLI:
```powershell
npx supabase storage cp -r ss:///selfies ./backup-selfies --experimental
```
(check the current CLI syntax in the docs)

## Test restore (do once during the pilot)
1. Create a second free Supabase project (test).
2. Restore the dump there.
3. Point a copy of config.js at the test project.
4. Open HR and check a few employees and DTR rows.

## Rules
- A backup you never restored is not a backup.
- Never store backups in a public folder or Git.
- Keep at least 2 copies (example: laptop + external drive or cloud).
