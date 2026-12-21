# Kiosk Setup Checklist

Use one dedicated device for the kiosk.

## Device
- Tablet is better than desktop (battery survives short blackouts).
- Desktop: use a small UPS for PC, monitor and router.
- Chrome or Edge, installed as an app, opens Oras full-screen on start.
- Screen never sleeps.
- No private/incognito mode. "Clear data on exit" turned off.
- Enough free disk space (selfies and the offline queue need space).

## When on
- On during office hours: before first shift until after last time-out.
- HR does not need to keep the dashboard open; data waits in Supabase.

## Offline
- The kiosk page is cached by the service worker so it opens without internet.
- Offline: PIN only (the QR cannot be checked without the server).
- PIN entries are saved in IndexedDB (browser storage) with the original scan time.
- "N waiting to sync" shows on the kiosk; it turns amber after 30 minutes.
- Closing the browser or turning off the device does NOT delete IndexedDB data.
- Data is lost only if: site data is cleared, browser clears data on exit, private window, or disk is nearly full.
- The kiosk asks the browser for persistent storage, but the browser may refuse (Firefox asks the user).

## Sync
- When internet returns, the kiosk sends the oldest entries first, every 30 seconds.
- An entry is deleted only after Supabase confirms it.
- Each entry has a unique ID, so a retry never creates a duplicate.
- HR sees late-synced / clock-drift / offline-sync flags.

## Backup for blackout
- Paper logbook at the guard or HR desk.
- HR then adds a Correction or manual entry with reason "blackout".
- If the whole office is down, HR marks the day as blackout so nobody is Late or Absent.

## Prototype note
- Offline PIN check uses PIN hashes cached on the kiosk while it was online.
  For production, sign queued entries with a kiosk secret or a small local server.
- If an entry is ever lost, HR can add a Correction.
