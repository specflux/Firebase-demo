# 🏫 JSS Tailoring Akademi — Learning Portal

An education platform on **Cloudflare Pages + Workers**, with **Supabase** for
auth, Postgres and file storage. Two roles, one codebase, no build step.

| Role | What they can do |
|------|------------------|
| **Lecturer** | Upload learning materials (typed notes and/or a file) · create assignments with due dates and marks · review every student submission grouped by assignment |
| **Student** | Browse, search, read and download materials · read assignment briefs · submit work (text and/or a file) and see what's still outstanding |

Both roles sign up and log in with email + password, and every page is gated by role.

## Layout

```
public/                    Static site — this is what Pages serves
  index.html               Marketing landing page
  login.html               Log in / sign up (with role picker)
  lecturer-*.html          Dashboard · materials · assignments · submissions
  student-*.html           Dashboard · materials · assignments
  404.html
  styles.css
  js/                      ES modules, one per page + shared common.js
  _headers                 Security headers + cache policy
  _routes.json             Only /api/* invokes a Worker

functions/                 Cloudflare Pages Functions (Workers)
  api/config.js            GET  — serves Supabase URL + anon key from env
  api/upload-url.js        POST — brokers signed uploads to Supabase Storage

schema.sql                 Postgres tables, RLS policies, storage buckets
wrangler.toml              Pages project config
```

## How the pieces fit

- **Pages** serves `public/` from the edge.
- **Supabase** owns auth and data. The browser talks to it directly with the
  anon key, and **Row Level Security** decides what each user can read or write.
- **Workers** sit in front of the one thing RLS can't do well: file uploads.
  RLS can gate *who* writes to a bucket, but it can't see a file's size, name
  or type. `/api/upload-url` checks all three, plus the caller's role, then
  issues a short-lived signed upload URL using the service-role key — which
  never reaches the browser.

Uploads are the only server-side hop. Reads, writes and downloads stay
client-side and RLS-protected, so the app keeps working even if Functions are
unavailable.

## Data model

See [`schema.sql`](schema.sql) for the full definition.

```
profiles     (id → auth.users, full_name, email, role, created_at)
materials    (id, title, subject, description, content,
              file_path, file_name, file_size,
              created_by → profiles, created_by_name, created_at)
assignments  (id, title, subject, description, due_date, total_marks,
              created_by → profiles, created_by_name, created_at)
submissions  (id, assignment_id → assignments, assignment_title,
              student_id → profiles, student_name, content,
              file_path, file_name, file_size, submitted_at,
              unique(assignment_id, student_id))
```

## Setup

### 1. Supabase

1. Create a project at <https://supabase.com/dashboard>.
2. SQL Editor → New query → paste all of [`schema.sql`](schema.sql) → Run.
   This creates the tables, the sign-up trigger, every RLS policy and both
   storage buckets. It's idempotent, so re-running is safe.
3. While testing, turn **off** email confirmation:
   Authentication → Sign In / Providers → Email → **Confirm email** off.
   (Leave it on and signup will tell users to check their inbox instead —
   both paths work.)
4. Settings → API — you'll need the Project URL, the `anon` key, and the
   `service_role` key.

### 2. Cloudflare Pages

Connect the repo (Workers & Pages → Create → Pages → Connect to Git), or push
directly:

```bash
npm install -g wrangler
wrangler login
wrangler pages deploy
```

Then set the variables under **Settings → Variables and Secrets**:

| Name | Type | Value |
|------|------|-------|
| `SUPABASE_URL` | Plaintext | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Plaintext | your `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | your `service_role` key |

Set them for **both** Production and Preview if you use preview deployments.

> The `service_role` key bypasses RLS entirely. Store it as a Secret, never as
> plaintext, and never put it in `public/`.

## Run locally

With Functions (recommended — matches production):

```bash
cp .dev.vars.example .dev.vars   # then fill in your keys
npx wrangler pages dev
```

Static only, no Functions:

```bash
npx serve public
```

In static mode `/api/config` isn't there, so the client falls back to the
constants at the top of `public/js/supabase-config.js` — fill those in if you
want this path to work. Uploads fall back to a direct RLS-guarded upload.

## Try it out

1. Sign up as a **Lecturer** → upload a material and create an assignment.
2. Log out, sign up as a **Student** (different email) → the material and
   assignment are there. Download the notes, then submit your work.
3. Log back in as the lecturer → the submission appears under **Submissions**,
   flagged on time or late.

## Notes & current limits

- **Uploads are gated at the edge**: 20 MB max, extension allowlist, role must
  match the bucket, and the storage path is chosen by the Worker so a client
  can never write outside its own folder.
- **Files are private.** Both buckets are private; download links are signed on
  demand and expire, so no permanent public link to student work exists.
- **Everyone sees everything.** No course enrolments yet — all materials and
  assignments are visible to every signed-in user. Adding a `course_id` column
  plus a membership table is the natural next step.
- **One submission per assignment**, enforced by a unique constraint in the
  database. No re-submit or edit flow yet.
- **No grading.** Lecturers can read submissions but not yet score them.
