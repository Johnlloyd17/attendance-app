# Supabase Setup, Step by Step (Oras HR Attendance)

Last checked against the Supabase docs: 2026-12-21. Dashboard menu names can change a little, so if a name is different, look for the closest one.

Plan: use one **hosted** Supabase project. You do not need Docker for now.

---

## Part 1. Create the project (in the browser)

1. Go to **supabase.com** and sign in (GitHub login is the easiest).
2. Click **New project**.
3. Fill in:
   - **Organization:** your own organization.
   - **Name:** `oras-hr`
   - **Database password:** click Generate, then **save it in a password manager now**. You will need it in Part 3.
   - **Region:** the closest one to Surigao City (Southeast Asia, Singapore).
   - **Plan:** Free.
4. Click **Create new project** and wait until it says the project is ready (about 2 minutes).

## Part 2. Get your keys

Open **Settings > API Keys** in the dashboard (the **Connect** button at the top also shows the URL and key).

| Item                | Looks like                     | Where it may go                                                |
| ------------------- | ------------------------------ | -------------------------------------------------------------- |
| Project URL         | `https://abcdefgh.supabase.co` | Front end: OK                                                  |
| **Publishable key** | `sb_publishable_...`           | Front end: OK (low privilege, protected by Row Level Security) |
| **Secret key**      | `sb_secret_...`                | **Server functions only. Never in a browser, never in Git.**   |

- The older `anon` and `service_role` keys (long text starting with `eyJ`) still work, but Supabase plans to remove them in early 2027. Use the new keys.
- The part before `.supabase.co` in the URL is your **project ref**. You need it in Part 3.

## Part 3. Prepare the project folder and install the Supabase CLI

You need Node.js 20 or newer. Open a terminal in your `oras` project folder.

```
npm init -y
npm install supabase --save-dev
npx supabase login
npx supabase init
npx supabase link --project-ref YOUR_PROJECT_REF
```

- `login` opens the browser to sign in.
- `init` creates the `supabase/` folder (migrations, functions, config).
- `link` connects the folder to your hosted project. It asks for the database password from Part 1.

Then protect your secrets. Create `.gitignore` with:

```
.env
node_modules/
supabase/.temp/
```

## Part 4. Create the first table with a migration

A migration is a numbered SQL file. Every database change is made this way, so the database can always be rebuilt.

1. Create the file:
   ```
   npx supabase migration new create_employees
   ```
   It appears in `supabase/migrations/` with a timestamp in its name.
2. Open that file and paste:

   ```sql
   create table public.employees (
     id uuid primary key default gen_random_uuid(),
     user_id uuid unique references auth.users(id),
     employee_no text unique not null,
     full_name text not null,
     department text,
     role text not null default 'employee' check (role in ('employee','manager','hr')),
     pin_hash text,
     active boolean not null default true,
     created_at timestamptz not null default now()
   );

   -- Row Level Security: nobody can read the table until a policy allows it.
   alter table public.employees enable row level security;

   create policy "employee reads own row"
     on public.employees for select to authenticated
     using (user_id = (select auth.uid()));
   ```

3. Send it to Supabase:
   ```
   npx supabase db push
   ```
4. Check in the dashboard under **Table Editor**: the `employees` table should be there, with **RLS enabled**.

Rule: **every table gets `enable row level security` and at least one policy.** HR and manager access policies are added later, table by table.

Next migrations, in this order (one file each):
`devices`, `kiosks`, `scans`, `attendance_days`, `time_edits`, `requests`, `holidays`, `schedules`, `blackouts`, `manual_entries`, `audit_log`.

## Part 5. Login (Authentication)

1. Open **Authentication** in the dashboard and make sure the **Email** provider is on.
2. Turn **off** public sign-ups (look for "Allow new users to sign up" in the auth settings). Employees must not create their own accounts.
3. Under **Authentication > Users**, add the first HR user by hand (email and password).
4. Add a row for that user in `employees` with `role = 'hr'` and their `user_id`.

## Part 6. Storage for selfies

1. Open **Storage** and click **New bucket**.
2. Name: `selfies`. Keep it **private** (do not make it public).
3. Access rules (policies) are added in a migration later: an employee may upload their own selfie, and only HR may view them.

## Part 7. Server functions (later phases)

These are the small functions from the plan: `qr-token`, `verify-scan`, `compute-dtr`.

```
npx supabase functions new qr-token
npx supabase functions deploy qr-token
npx supabase secrets set QR_SIGNING_SECRET=put-a-long-random-text-here
```

- Functions run on Supabase's servers. This is the only place the **secret key** and `QR_SIGNING_SECRET` are used.
- Supabase gives functions access to the project keys automatically. We will confirm the exact variable names in the docs when we write them.

## Part 8. Connect the front end

Plain JS has no `.env` reader, so the two safe values go in one file: `public/shared/config.js`

```js
// Safe to expose: the publishable key is protected by Row Level Security.
// NEVER put the secret key here.
window.ORAS = {
  SUPABASE_URL: "https://YOUR_PROJECT_REF.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_xxxxxxxx",
};
```

Then `public/shared/supabase-client.js`:

```js
// Load the supabase-js library before this file (use an exact version, not "latest").
const db = supabase.createClient(
  window.ORAS.SUPABASE_URL,
  window.ORAS.SUPABASE_PUBLISHABLE_KEY,
);
```

All database calls go through `public/shared/api.js`, which uses `db`.

Create `.env.example` (committed) with empty names only:

```
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
```

Keep real secrets in `.env` (not committed).

## Part 9. Test that it works

1. In the SQL Editor or Table Editor, add one test employee.
2. From a test page, run `await db.from("employees").select("*")`.
   - Not signed in: you should get **no rows**. That proves RLS is working.
   - Signed in as that employee: you should get **only their own row**.
3. Try to read or write with a wrong user. It must fail.

## Part 10. Safety checklist

- [ ] Secret key is not in any front-end file or in Git.
- [ ] Database password and secret key are in a password manager.
- [ ] Every table has RLS on and a policy.
- [ ] `selfies` bucket is private.
- [ ] Public sign-up is off.
- [ ] Free-plan limits checked (inactive free projects can pause; storage and bandwidth are limited). Fine for the pilot; use a paid plan or an office server for real use.
- [ ] Privacy: selfies and location are personal data (Data Privacy Act). Decide retention and who can view them.

## Common mistakes

- Putting the secret key in `config.js`. (Use the publishable key there.)
- Creating a table in the dashboard by hand and forgetting the migration. Always use a migration file.
- Forgetting `enable row level security`. The table is then open to anyone with the publishable key.
- Running `db push` before `link`. Link first.
