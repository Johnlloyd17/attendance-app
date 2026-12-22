-- Kiosk pairing codes. HR makes a code, the kiosk device uses it once.
-- Only a hash of the code is saved. The kiosk-pair function checks it.

create table if not exists public.kiosk_pairing (
  id          bigint generated always as identity primary key,
  kiosk_id    text not null references public.kiosk(id) on delete cascade,
  code_hash   text not null,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  attempts    int not null default 0,
  created_by  text,
  created_at  timestamptz not null default now()
);

create index if not exists kiosk_pairing_lookup
  on public.kiosk_pairing (kiosk_id, created_at desc);

alter table public.kiosk_pairing enable row level security;

-- HR (signed in) can make codes. Nobody can read them from the browser.
-- The kiosk-pair function uses the service role, which skips RLS.
drop policy if exists "hr creates pairing codes" on public.kiosk_pairing;
create policy "hr creates pairing codes"
  on public.kiosk_pairing for insert to authenticated
  with check (true);
