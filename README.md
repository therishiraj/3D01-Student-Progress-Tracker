# SPRS — Student Progress Record System

**Lovely Professional University · School of Computing and AI**

SPRS replaces the department's Excel-sheet workflow for tracking students — one spreadsheet per mentor, manually updated, easy to lose, impossible to search across — with a single shared web app. Every student has one permanent digital record that every mentor, HOD, and admin looks at through the same lens, and every mentoring conversation, placement update, or academic note is logged once and instantly reflected everywhere: the student's file, the mentor's dashboard, the department's reports, and the school-wide analytics.

---

## What problem this actually solves

If you're currently keeping student data in Excel, here's what changes:

| In Excel | In SPRS |
|---|---|
| One file per mentor, scattered across laptops/emails | One shared, live database everyone sees the same version of |
| Re-typing a student's placement status in 3 different sheets | Update it once on the student's record — the dashboard, reports, and placement tracker all update automatically |
| No record of *when* or *why* you talked to a student | Every mentoring conversation is logged as a timestamped "Interaction" with type, notes, and follow-up date |
| Manually counting how many students are "at risk" (low CGPA, low attendance, backlogs) | The dashboard auto-flags at-risk students the moment their data crosses a threshold |
| No audit trail — anyone with the file can change anything | Every record change is logged (who, what, when) in the Audit Trail, and access is role-gated |
| Building a department report = an afternoon of pivot tables | Reports (mentor performance, department health, school-wide) are generated live from the same data |

---

## Who uses it, and what they can do

Access is role-based. Everyone signs into the same app; what they see depends on their role.

| Role | What they see & do |
|---|---|
| **Mentor** | Their own assigned students only. Add/edit student records, log interactions (meetings, calls, reviews), track each student's placement journey, upload documents. |
| **HOD** (Head of Department) | Everything a mentor sees, plus all mentors and students in their department. Approves new faculty registrations, reassigns mentors, views department-wide reports and the department audit trail. Can also personally act as a mentor. |
| **Admin / HOS** (Head of School) | School-wide visibility across every department. Manages schools/departments, faculty accounts, and role assignments. Views school-wide analytics and the full audit trail. |

New faculty accounts are **self-registered but locked until approved** — a mentor signs up via the "Faculty Register" tab, and their account sits in a pending state until an HOD or Admin verifies them from Administration. This is deliberate: it stops random sign-ups from getting instant access to student data.

---

## What's actually inside

- **Student Records** — one record per student holding personal details, family/emergency contacts, academic standing (CGPA, attendance, backlogs), prior qualifications (10th/12th/graduation), and placement status/links (LeetCode, GitHub, LinkedIn), all in one tabbed editor.
- **Interactions** — a fast log of every mentoring touchpoint (placement discussion, resume review, interview feedback, academic review, personal counselling, etc.), with structured fields for what was discussed, observations, and a follow-up date.
- **Placements** — tracks companies visiting for drives, which students registered/participated, round-by-round outcomes, and rejection reasons — so patterns (e.g. "students keep failing at the coding round") become visible instead of anecdotal.
- **Reports** — auto-generated, role-scoped: mentors see their own performance and student placement status; HODs see department health, faculty compliance, and rejection-reason breakdowns; Admins see school-wide numbers.
- **Dashboard** — role-specific home screen. Mentors see a follow-up agenda and their recent interactions; HODs see department control-center metrics and an unassigned-mentees queue; Admins see school-wide analytics.
- **Administration** — manage schools/departments, faculty accounts, verify pending registrations, and assign roles.
- **Audit Trail** — a chronological log of who did what, for accountability.

---

## Tech stack

- **Frontend:** React 19 + Vite 8, React Router
- **Backend:** Firebase (Authentication + Firestore — no custom server; the frontend talks to Firebase directly)
- **File storage:** Azure Blob Storage (student photos, documents, meeting evidence)
- **Hosting:** Firebase Hosting (recommended — see [Deployment](#deployment))

---

## Running it locally

### 1. Prerequisites

- [Node.js](https://nodejs.org/) 18+ and npm
- A [Firebase](https://console.firebase.google.com/) project with **Authentication** (Email/Password, and optionally Google) and **Firestore Database** enabled
- An [Azure Storage](https://portal.azure.com/) account with a Blob container (for photo/document uploads)

### 2. Clone and install

```bash
git clone https://github.com/therishiraj/3D01-Student-Progress-Tracker.git
cd 3D01-Student-Progress-Tracker
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root (this is already git-ignored):

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your_project-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id

VITE_AZURE_STORAGE_ACCOUNT=your_storage_account_name
VITE_AZURE_STORAGE_CONTAINER=your_container_name
VITE_AZURE_STORAGE_SAS_TOKEN=your_sas_token
```

You'll find the Firebase values under **Project Settings → General → Your apps** in the Firebase console. The Azure SAS token is generated under your storage account's **Shared access signature** blade — scope it to the container you'll use, with read/write/create permissions.

### 4. Deploy Firestore security rules

The app ships with `firestore.rules` and `firestore.indexes.json` that enforce the role-based access described above. Push them to your Firebase project before running the app, otherwise every read/write will be rejected:

```bash
npm install -g firebase-tools   # if you don't have it already
firebase login
firebase deploy --only firestore
```

### 5. Create the first Admin account

Since new accounts start unverified and need an HOD/Admin to approve them, the *very first* account has to be created directly with elevated access. A script for exactly this is included:

```bash
node scripts/createAdmin.js <email> <password> "<Your Name>" [departmentId] [uidCode] [school]
```

Example:

```bash
node scripts/createAdmin.js admin@lpu.in "StrongPassword123" "Dr. Jane Doe" dept_aiml 24001
```

This creates a Firebase Auth account and a matching Firestore `users` profile with `role: admin` and `isVerified: true` — no approval needed. Log in with these credentials and you're the school-wide admin.

> **Optional — demo data:** `scripts/seedDatabase.mjs` and `scripts/seedRunner.mjs` seed the database with sample schools, departments, mentor accounts, and a demo password, useful for exploring the app without manually creating every account. Review the script before running it — it creates real Firebase Auth accounts.

### 6. Run the dev server

```bash
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173`).

---

## Logging in and using it, end to end

1. **First login:** go to `/login` and sign in with the Admin account you created in step 5 above.
2. **Set up your org structure:** as Admin, go to **Administration** and create your Schools and Departments (or use the demo seed data as a starting point).
3. **Bring your faculty on board:** mentors and HODs use the **"Faculty Register"** tab on the login screen to create their own accounts (name, university email, UID, department, password). Their account sits pending until you verify it.
4. **Approve pending faculty:** as Admin or HOD, go to **Administration**, find the pending account, and verify it. They can now log in.
5. **Add your students:** as a mentor (or HOD acting as mentor), go to **Students → Add New Student** and fill in the record — the form is split into 5 tabs (Identity, Family, Academics, Qualifications, Placement) so you don't have to fill everything in one sitting. Progress badges on each tab show how much of that section is filled, and your entries auto-save as a draft locally so a closed tab won't lose your work.
6. **Log every mentoring conversation:** instead of writing a note in a spreadsheet cell, open the student's record and click **Add Interaction** — pick the type (resume review, placement discussion, personal counselling, etc.), add your observations, and set a follow-up date if one's needed. This is the core habit that replaces manual Excel updates: log it once here, and it shows up in your dashboard's follow-up agenda, the student's timeline, and department reports automatically.
7. **Track placements:** log companies and drives under **Placement**, and mark which students registered, participated, and their round-by-round outcome. Rejection reasons feed directly into the reporting so patterns are visible instead of guessed at.
8. **Check your dashboard regularly:** it surfaces what needs attention — students overdue for a follow-up, at-risk students (low attendance/CGPA/high backlogs), and (for HODs/Admins) unassigned students or faculty workload imbalances — instead of you having to scan a spreadsheet for red flags.
9. **Pull a report when you need one:** **Reports** are generated live from whatever's already logged — no separate export/compile step, because the data was entered once at the source.

---

## Deployment

The app is a static Vite build (`npm run build` → `dist/`) that talks directly to Firebase and Azure — there's no backend server to deploy. **Firebase Hosting** is the natural choice since Firestore is already configured here.

```bash
npm run build
firebase init hosting     # first time only — choose your project, set "dist" as the public directory,
                           # and answer "yes" to configuring it as a single-page app
firebase deploy --only hosting
```

Set the same environment variables listed above wherever your build runs (locally, or as CI/CD secrets) — Vite bakes `VITE_`-prefixed variables into the build at build time, so they must be present *before* `npm run build`, not just at runtime.

If you'd rather use Vercel or Netlify instead, both auto-detect a Vite project — just set the build command to `npm run build`, the output directory to `dist`, add the environment variables in their dashboard, and configure a catch-all rewrite to `index.html` for client-side routing to work on page refresh.

---

## Project structure

```
src/
├── modules/           # One folder per feature area (students, interactions, placements, reports, settings, dashboard, auth)
├── components/        # Shared UI (search, notifications, modals)
├── contexts/           # AuthContext (login/roles) and ThemeContext (dark mode)
├── config/             # Firebase/Azure config, dropdown constants, role definitions
├── services/           # Firestore/Azure data-access layer
└── utils/              # Shared helpers

scripts/                # One-off Node scripts: bootstrap the first admin, seed demo data
firestore.rules          # Role-based read/write access rules
firestore.indexes.json   # Composite indexes required by the app's queries
```

---

## Contributing

Standard flow: branch off `main`, make your change, run `npm run lint` and `npm run build` to confirm nothing's broken, then open a pull request.
