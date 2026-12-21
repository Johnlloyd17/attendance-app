-- Phase 9: hardening (storage policies for selfies)
-- Run after Phase 8. Bucket "selfies" must already exist (Storage > New bucket).

-- Private bucket: no public read.
insert into storage.buckets (id, name, public)
values ('selfies', 'selfies', false)
on conflict (id) do update set public = false;

-- Phone (anon) may upload a selfie, but not read them back.
drop policy if exists "selfie upload" on storage.objects;
create policy "selfie upload" on storage.objects
  for insert to anon
  with check (bucket_id = 'selfies');

-- HR (signed in) may read and delete selfies.
drop policy if exists "selfie read hr" on storage.objects;
create policy "selfie read hr" on storage.objects
  for select to authenticated
  using (bucket_id = 'selfies');

drop policy if exists "selfie delete hr" on storage.objects;
create policy "selfie delete hr" on storage.objects
  for delete to authenticated
  using (bucket_id = 'selfies');
