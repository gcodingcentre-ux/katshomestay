# Kat Homestays

Multi-page editorial website (`public/`) + Vercel serverless API (`api/`) + Supabase (Postgres and Storage).

```
public/    admin.html, css, js, default photos
api/       page.js (home and editorial routes), bookings.js, availability.js, feedback.js, chat.js, admin/
lib/       default content, page template, storage, auth
supabase/  schema.sql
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
   `ADMIN_USERNAME`, `ADMIN_PASSWORD` (at least 8 characters), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
3. Deploy. Every push to `main` redeploys.

## Local development
```bash
npm install
cp .env.example .env      # fill in real values
npx vercel dev            # http://localhost:3000
```

## Daily use
Sign in at `/admin` with your admin ID and password.
- **Bookings**: confirm or cancel requests. Cancelled dates become free again.
- **Guest feedback**: approve or reject submissions. Approved feedback is shown above the footer on every public page.
- **Website content**: edit all text, photos, rooms, gallery, feedback panel labels, contact details, the WhatsApp number and the Facebook and Instagram links. Add and reorder homepage hero slides in the **Top banner** section. **Preview**, then **Save changes**. No redeploy or GitHub token is needed.

The public site has separate Home, About, Rooms, Experiences, Gallery and Getting Here pages. The stay planner checks dates first, then asks for guest details and saves the request to Supabase before offering a WhatsApp handoff. The gallery has a keyboard-friendly photo viewer. The layout uses the existing property photos and palette; it does not use video.

Saved content and uploaded photos are kept in a public Supabase Storage bucket named `site`, created automatically on the first save. The last 20 saved versions are kept. Rooms are stored in the `rooms` table.

## Feedback and Tuhin
If Supabase was already set up before this version, run `supabase/migrations/002_feedback.sql` once in **Supabase > SQL Editor**. It only adds the `feedback` table and index; it does not change rooms or bookings. New submissions are private and pending until you approve them in `/admin`.

Tuhin answers using the published website content, room descriptions, capacity and any room rates entered in the dashboard. It does not need another API key or external AI service. When a detail is not on the site, Tuhin says so and offers the WhatsApp handoff instead of inventing an answer.

The homepage keeps its primary hero photo and can rotate through additional photos uploaded under **Admin > Website content > Top banner > Hero slides**. The slider has manual controls and pauses while a visitor is interacting with the hero.

## Login protection
- After 5 failed sign-ins from one address, login is blocked for 15 minutes. This count is per server instance.
- For a stronger limit, in Vercel open **Firewall > Configure > New Rule**: Request Path equals `/api/admin/login`, action **Rate Limit**, for example 10 requests per 60 seconds by IP.
- Set `ADMIN_SESSION_SECRET` to a long random string (for example `openssl rand -hex 32`) and redeploy. Changing it signs everyone out.

## Notes
- Each room is a single unit. Pending and confirmed bookings block dates, and the database rejects overlaps.
- Row Level Security is on with no public policies, so the tables are only reachable through these API functions.
