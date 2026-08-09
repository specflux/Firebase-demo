# 🏫 JSS Tailoring Akademi — Firebase Learning Portal

A working education platform built on **Firebase**, using the JSS Tailoring Akademi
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

- **Firebase Authentication** — email/password sign-in.
- **Cloud Firestore** — users, materials, assignments, submissions.
- **Firebase Storage** — optional file attachments for materials and submissions.
- **Firebase Hosting** — serves the static site.

Plain ES modules loaded from the Firebase CDN. No bundler, no framework, no `npm install`.

## Data model

```
users/{uid}        { displayName, email, role, createdAt }
materials/{id}     { title, subject, description, content,
                     fileUrl?, fileName?, fileSize?, filePath?,
                     createdBy, createdByName, createdAt }
assignments/{id}   { title, subject, description, dueDate, totalMarks,
                     createdBy, createdByName, createdAt }
submissions/{id}   { assignmentId, assignmentTitle, studentId, studentName,
                     content, fileUrl?, fileName?, fileSize?, filePath?,
                     submittedAt }
```

`role` on the user's profile is what the security rules read to decide who may
create materials/assignments (lecturers) and who may create submissions (students).

## Setup

1. **Create a Firebase project** at <https://console.firebase.google.com>.

2. **Add a Web app**, then paste the generated config into
   [`js/firebase-config.js`](js/firebase-config.js), replacing the placeholders.

3. **Enable the services** in the console:
   - **Authentication → Sign-in method → Email/Password → Enable**
   - **Firestore Database → Create database** (production mode — rules are in this repo)
   - **Storage → Get started** *(optional — only needed for file attachments)*

4. **Deploy the rules:**

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add          # pick your project
   firebase deploy --only firestore:rules,storage
   ```

## Run locally

The app uses ES modules, so it must be served over HTTP — opening the files
directly with `file://` will not work.

```bash
npx serve .
# or
python3 -m http.server 5000
# or
firebase serve --only hosting
```

## Deploy

```bash
firebase deploy
```

## Try it out

1. Sign up as a **Lecturer** → upload a material and create an assignment.
2. Log out, sign up as a **Student** (a different email) → the material and
   assignment are there. Download the notes, then submit your work.
3. Log back in as the lecturer → the submission shows up under **Submissions**,
   flagged on time or late.

## Notes & current limits

- **Storage is optional.** Typed notes and text submissions work on the free Spark
  plan. File attachments need Storage enabled (Blaze plan on newer projects); if it
  isn't enabled the app shows a friendly message instead of breaking.
- **Everyone sees everything.** There are no course enrolments yet — all materials
  and assignments are visible to all signed-in users. Adding a `courseId` to the
  documents and the rules is the natural next step.
- **One submission per assignment.** The student UI hides the submit button after
  turning work in; there's no re-submit or edit flow yet.
- **No grading.** Lecturers can read submissions but not yet score them.
