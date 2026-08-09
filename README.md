# 📚 EduPortal — Firebase Demo

A small learning-portal web app built on **Firebase**. It supports two roles:

- **Lecturer** — upload materials (dummy notes and/or files) and create assignments.
- **Student** — view/download materials, and view/submit assignments.

Everything runs client-side using the Firebase JavaScript SDK — no build step, no server.

## Features

| Area | What you can do |
|------|-----------------|
| **Auth** | Sign up / log in with email + password. Pick a role (lecturer or student) at sign-up. |
| **Lecturer** | Upload materials as typed notes or file attachments · create assignments with a due date · view student submissions per assignment. |
| **Student** | Browse & download all materials · read assignments · submit an answer (text and/or file). |

## Tech

- **Firebase Authentication** — Email/Password sign-in.
- **Cloud Firestore** — stores users, materials, assignments and submissions.
- **Firebase Storage** — stores optional file attachments (materials & submissions).
- **Firebase Hosting** — serves the static site.

## Data model (Firestore)

```
users/{uid}          { displayName, email, role, createdAt }
materials/{id}       { title, description, content, fileUrl?, fileName?, filePath?,
                       createdBy, createdByName, createdAt }
assignments/{id}     { title, description, dueDate, createdBy, createdByName, createdAt }
submissions/{id}     { assignmentId, assignmentTitle, studentId, studentName,
                       content, fileUrl?, fileName?, filePath?, submittedAt }
```

## Setup

1. **Create a Firebase project** at <https://console.firebase.google.com>.

2. **Add a Web app** to the project, and copy the generated config into
   [`js/firebase-config.js`](js/firebase-config.js), replacing the placeholder values.

3. **Enable the services** in the Firebase console:
   - **Authentication → Sign-in method → Email/Password → Enable**
   - **Firestore Database → Create database** (start in production mode; rules are provided)
   - **Storage** → Get started (optional — only needed for file attachments; requires the
     Blaze plan on newer projects. Typed notes work without it.)

4. **Deploy the security rules** (recommended):

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # select your project
   firebase deploy --only firestore:rules,storage
   ```

## Run locally

The app uses ES modules, so open it through a local server (not `file://`):

```bash
# any static server works, e.g.:
npx serve .
# or
python3 -m http.server 5000
```

Then visit the printed URL and open `index.html`.

Or use the Firebase CLI:

```bash
firebase serve --only hosting
```

## Deploy

```bash
firebase deploy
```

## Notes

- Roles are stored on the user's Firestore profile and enforced by the security rules
  in [`firestore.rules`](firestore.rules) — lecturers can create materials/assignments,
  students can create submissions.
- If you don't want to enable Storage, just use the **Notes** field for materials and the
  **text answer** for submissions; both work on the free Spark plan.
