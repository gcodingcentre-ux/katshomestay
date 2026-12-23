# Kat Homestays

Static website (`public/`) + Vercel serverless API (`api/`) + Supabase (Postgres).

```
kat-homestays/
├── public/                 Website, served as-is
│   ├── index.html
│   ├── admin.html          Booking manager (/admin)
│   ├── css/styles.css
│   ├── js/main.js
│   └── images/
├── api/                    Serverless functions
│   ├── rooms.js            GET   /api/rooms
│   ├── availability.js     GET   /api/availability?room=&check_in=&check_out=
│   ├── bookings.js         POST  /api/bookings
│   └── admin/
│       ├── login.js        POST  /api/admin/login   (username/password -> session)
│       └── bookings.js     GET/PATCH /api/admin/bookings  (needs admin session)
├── lib/                    Shared code (Supabase client, validation, auth)
├── supabase/schema.sql     Tables, double-booking guard, seed rooms
├── vercel.json  package.json  .env.example  .gitignore
```

## 1. Supabase
1. Create a project at supabase.com.
2. Open **SQL Editor**, paste `supabase/schema.sql`, run it.
3. Copy the **Project URL** and the **service_role** key (Project Settings > API).
   The service_role key is a secret: use it only in Vercel's environment variables.

## 2. GitHub
```bash
git init && git add . && git commit -m "Kat Homestays"
git branch -M main
git remote add origin https://github.com/YOUR-USER/kat-homestays.git
git push -u origin main
```

## 3. Vercel
1. **Add New > Project**, import the GitHub repo. Framework preset: **Other** (no build command).
2. Add these **Environment Variables** (see `.env.example`):
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WHATSAPP_NUMBER`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`
3. Deploy. Every push to `main` redeploys.

## Local development
```bash
npm install
cp .env.example .env      # fill in real values
npx vercel dev            # http://localhost:3000
```

## Daily use
- Guests submit the booking bar. The request is saved as **pending**, and the guest gets a WhatsApp link with their reference.
- Open `/admin` and sign in with the admin username/password you set in Vercel (or stored in Supabase). Then **Confirm** or **Cancel** bookings. Cancelled dates become free again.
- Edit the website in `/admin` > **Website content** (see below).
- Room capacity, adding rooms and hiding rooms are still done in Supabase **Table Editor > rooms**.

## Contact buttons
The site has a WhatsApp button (bottom right) and Facebook and Instagram icons (right middle).

1. Once, in the Supabase **SQL Editor**, run `supabase/schema.sql` again (safe to re-run; it adds the `settings` table).
2. In `/admin` > **Contact buttons**, enter the WhatsApp number and the two links, then **Save**. No redeploy is needed.

The buttons go through `/api/go`. Until a value is saved, that button leads to the "Getting here" section. `WHATSAPP_NUMBER` in Vercel is now only a fallback for a blank number.

## Website content editor
1. On GitHub: **Settings > Developer settings > Fine-grained tokens**. Give access to this repository only, with **Contents: Read and write**.
2. In `/admin` > **Website content**, enter `owner/repository`, the branch and the token.
3. Edit, **Preview**, then **Publish changes**. This commits `public/index.html` and new photos; Vercel redeploys.

- Uploaded photos are resized and converted to WebP in the browser (JPEG/PNG where the browser cannot make WebP).
- Room text, price and photo entered here override the database values on the website only.
- The editor commits to the repository, so run `git pull` before changing code locally.

## Login protection
- After 5 failed sign-ins from one address, login is blocked for 15 minutes. This count is per server instance.
- For a stronger limit, in Vercel open **Firewall > Configure > New Rule**: Request Path equals `/api/admin/login`, action **Rate Limit**, for example 10 requests per 60 seconds by IP.
- Set `ADMIN_SESSION_SECRET` to a long random string (for example `openssl rand -hex 32`) and redeploy. Changing it signs everyone out.

## Notes
- Each room is a single unit. Pending and confirmed bookings block dates, and the database rejects overlaps even if two guests submit at once.
- Row Level Security is on with no public policies, so the database is only reachable through these API functions.
- Admin login accepts credentials from Vercel env vars (`ADMIN_USERNAME`/`ADMIN_PASSWORD`) or, if those are not set, from a Supabase admin table (e.g. `admins` / `admin_users` with username + password columns).
