# 🏫 JSS Tailoring Akademi — Supabase Learning Portal

A working education platform built on **Supabase**, using the JSS Tailoring Akademi
design system. Two roles, one codebase, no build step.

| Role | What they can do |
|------|------------------|
| **Lecturer** | Upload learning materials (typed notes and/or a file) · create assignments with due dates and marks · review every student submission grouped by assignment |
| **Student** | Browse, search, read and download materials · read assignment briefs · submit work (text and/or a file) and see what's still outstanding |

Both roles sign up and log in with email + password, and every page is gated by role.

## Pages

```
index.html                 Marketing landing page
login.html                 Log in / sign up (with role picker)

lecturer-dashboard.html    Live metrics + recent activity
lecturer-materials.html    Upload material  →  browse published materials
lecturer-assignments.html  Create assignment →  see submission counts
lecturer-submissions.html  All submissions, grouped by assignment

student-dashboard.html     Metrics, upcoming deadlines, latest materials
student-materials.html     Search / read / download materials
student-assignments.html   Read briefs, submit work in a modal

404.html                   Not-found page
```

## Tech

- **Supabase Auth** — email/password sign-in.
- **Supabase Postgres** — `profiles`, `materials`, `assignments`, `submissions`.
- **Row Level Security** — the database, not the client, decides who can do what.
- **Supabase Storage** — private buckets for material and submission files.

Plain ES modules loading `@supabase/supabase-js` from a CDN. No bundler, no
framework, no `npm install`.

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

`role` on the profile row is what the RLS policies read to decide who may create
materials and assignments (lecturers) and who may create submissions (students).

## Setup

1. **Create a project** at <https://supabase.com/dashboard>.

2. **Run the schema.** SQL Editor → New query → paste all of
   [`schema.sql`](schema.sql) → Run. This creates the tables, the sign-up
   trigger, every RLS policy, and both storage buckets. It's safe to re-run.

3. **Add your keys.** Settings → API, then paste the Project URL and the
   `anon` public key into [`js/supabase-config.js`](js/supabase-config.js).

   The anon key is designed to be public — RLS is what protects your data.

4. **Turn off email confirmation** *(recommended while you're testing)*.
   Authentication → Sign In / Providers → Email → toggle off **Confirm email**.

   Leave it on and the app will still work: after signing up you'll be told to
   check your inbox, and you log in once you've clicked the link.

## Run locally

The app uses ES modules, so it must be served over HTTP — opening the files
directly with `file://` will not work.

```bash
npx serve .
# or
python3 -m http.server 5000
```

## Deploy

It's a static site, so any static host works — drop the folder on Netlify,
Vercel, Cloudflare Pages, or GitHub Pages. There's nothing to build.

## Try it out

1. Sign up as a **Lecturer** → upload a material and create an assignment.
2. Log out, sign up as a **Student** (a different email) → the material and
   assignment are there. Download the notes, then submit your work.
3. Log back in as the lecturer → the submission shows up under **Submissions**,
   flagged on time or late.

## Notes & current limits

- **Files are private.** Both storage buckets are private; the app mints a
  short-lived signed URL when someone clicks Download, so no permanent public
  link to student work ever exists.
- **Everyone sees everything.** There are no course enrolments yet — all
  materials and assignments are visible to every signed-in user. Adding a
  `course_id` column plus a membership table is the natural next step.
- **One submission per assignment**, enforced by a unique constraint in the
  database. There's no re-submit or edit flow yet.
- **No grading.** Lecturers can read submissions but not yet score them.
