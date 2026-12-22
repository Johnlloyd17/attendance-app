# Kiosk pairing: setup steps (Supabase)

Do these once, in order. Nothing here touches your existing tables.

1. Copy the files into your project:
   - `supabase/migrations/20261222000000_kiosk_pairing.sql`
   - `supabase/functions/kiosk-pair/index.ts`
2. Push the table: `npx supabase db push`
3. Deploy the function (the kiosk is not signed in, so JWT check is off):
   `npx supabase functions deploy kiosk-pair --no-verify-jwt`
4. Replace the front-end files: `kiosk/index.html`, `kiosk/kiosk.js`, `kiosk/kiosk.css`,
   `hr/hr.html`, `hr/hr.js`, `hr/hr.css`, `shared/db.js`.
5. Use it:
   - HR: Settings > Kiosk > click **Pairing code** on the kiosk row.
   - Kiosk device: open the kiosk page, choose the Kiosk ID, type the code.

## Not done yet (needs your qr-token file)
The kiosk now sends `kiosk_secret` to `qr-token` and `pin-scan`, but those functions
still ignore it. Until they check it, the pairing is only a convenience, not a lock.
Send me `qr-token/index.ts` and `pin-scan/index.ts` and I will add the check:
reject when `kiosk_secret` does not match `kiosk.secret` for that `kiosk_id`.

## Notes
- The `kiosk.secret` column already exists (HR creates it when adding a kiosk).
- The code is 6 digits, one use, 10 minutes, locked after 5 wrong tries.
- A device keeps its pairing in the browser (localStorage). Clearing site data
  means pairing again.
