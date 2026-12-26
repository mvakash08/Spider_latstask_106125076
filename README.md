# SpiderForms: Application & Approval Portal

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white) ![JWT](https://img.shields.io/badge/JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

A web portal where institute departments and offices issue digital forms, students apply and upload documents, and each application moves through a configurable approval workflow.

Scope: **Level 1 (core application)**, **Level 2 (security, analytics, deployment)**, and **Level 3 (DAG workflows & conditional routing)** of the SpiderForms task.

## Features

| Role | What they can do |
|---|---|
| Student | Sign up with an NIT-T B.Tech roll number (`DDD1YYSSS`, auto-extracts department & year), see open & targeted forms, apply with files, track progress, inspect collapsible submitted answers/docs & history, correct and resubmit, download results |
| Department / Office | Build forms from scratch, from standard NIT-T templates, or by duplicating existing forms; choose audience and workflow; close or reopen forms; review applications; approve / reject / request corrections; attach a result document; see analytics |
| Admin | Add, remove and restore department and office accounts, see institute-wide analytics |

## Technologies

| Layer | Choice |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS 4, React Flow (`@xyflow/react`), Recharts |
| Backend | Node.js 24, Express 5, Mongoose, Multer |
| Database | MongoDB 8 |
| Security | JWT, bcrypt, AES-256-GCM, Helmet, rate limiting |
| Deployment | Docker, Docker Compose, nginx |

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Admin: accounts](docs/screenshots/02-admin-offices.png) |
| ![Form builder](docs/screenshots/04-form-builder.png) | ![Student: forms](docs/screenshots/06-student-forms.png) |
| ![Office review](docs/screenshots/09-review.png) | ![Correction](docs/screenshots/11-correction.png) |
| ![Completed application](docs/screenshots/13-completed.png) | ![Analytics](docs/screenshots/03-admin-analytics.png) |

More screens, including phone layouts, are in [docs/screenshots](docs/screenshots). They show made-up demo data.

## Setup

First, in the project folder, generate the secrets (needs [Node.js](https://nodejs.org) 22 or newer):

```powershell
node scripts/setup-env.js
```

This creates `.env` (including your admin password) and `secrets/master_key.txt`. Both are ignored by Git.

> **Back up `secrets/master_key.txt`.** Without it, uploaded documents can never be decrypted.

### Option A: Docker Compose

1. Install [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Keep "Use WSL 2" ticked, restart when asked, accept its terms and wait until it says the engine is running.
2. Build and start everything:

```powershell
docker compose up --build -d
```

3. Open http://localhost:8080 and log in with `ADMIN_ID` / `ADMIN_PASSWORD` from `.env`.
4. Optional demo data:

```powershell
docker compose exec backend npm run seed
```

Stop with `docker compose down`. Data is kept in the volumes. `docker compose down -v` **deletes** the database and documents.

### Option B: Without Docker

Terminal 1, the API. `dev:memory` runs a private MongoDB for you (downloaded on first use) and keeps its data in `backend/.data`:

```powershell
cd backend
```
```powershell
npm install
```
```powershell
npm run dev:memory
```

If you have MongoDB installed, use `npm run dev` instead (it connects to `MONGO_URI`).

Terminal 2, the website:

```powershell
cd frontend
```
```powershell
npm install
```
```powershell
npm run dev
```

Open http://localhost:5173. Optional demo data, in a third terminal while the API is running:

```powershell
cd backend
```
```powershell
npm run seed
```

### Default accounts & predefined forms (auto-created on startup)

On first startup, `ensureDefaults()` automatically creates:
- **9 B.Tech departments**: `civil` (`101`), `chem` (`102`), `mme` (`103`), `cse` (`106`), `eee` (`107`), `ece` (`108`), `ice` (`110`), `mech` (`111`), `prod` (`114`)
- **4 institute offices**: `academic`, `hostel`, `scholarship`, `welfare` (Dean, Students Welfare)
- **10 open predefined NIT-T forms** (editable before first submission, or duplicable anytime):
  - **Standard linear forms (7):** Requisition for Compensation Assessment, On-Duty (OD) Request — Individual, On-Duty (OD) Request — Group (Technical Events), Bonafide Certificate — Scholarship, Bonafide Certificate — Other Purposes, Hostel Room Change / Exchange, and Scholarship Renewal Application (2026-27).
  - **Level 3 conditional / parallel DAG forms (3):** Hostel Vacation / Leave Form (`Year 1`: Dept → Hostel; `Years 2–4`: Hostel directly), Off-Campus Workshop & Late Event Approval (parallel fan-out to Dean SW + conditional Hostel for Years 1–2, AND-join at Academic Office), and Core Lab Equipment & Safety Access (department-conditional Dean SW safety review for Civil/Chem/MME/Mech/Prod).

Legacy linear form arrays in existing databases are automatically migrated to DAG format on startup via `ensureDefaults()`, and the 3 Level 3 forms are added once via the `defaults_v2_dag` flag.

All auto-created department/office accounts use `SEED_PASSWORD` (or `ADMIN_PASSWORD` if `SEED_PASSWORD` is unset) in `.env`.

### Demo accounts (optional seed)

Added by `npm run seed` only if no student accounts exist yet. All use `SEED_PASSWORD` from `.env`:

- Offices & departments: `academic`, `hostel`, `scholarship`, `welfare`, `cse`, `ece`, `civil`, `chem`, `mme`, `eee`, `ice`, `mech`, `prod`
- Students: roll numbers `106126001`, `106125002`, `108124003`, `101123004`, `107125005`, `111124006`, `102126007`, `110123008`, `114125009`

Demo records are made up, but they are real database records created through the same workflow code, so analytics are computed from them exactly as from live data. Their timestamps are back-dated.

### First run without demo data

1. Sign up directly as a student using a valid 9-digit NIT-T B.Tech roll number (e.g., `106125076`) — department and year are extracted automatically, and the 10 predefined forms (including 3 Level 3 DAG examples) are already available.
2. Or log in as `ADMIN_ID` / `ADMIN_PASSWORD` to manage departments/offices, or log in as an office (e.g., `academic`, `cse`) to create custom forms or start from a standard template.

### Tests

```powershell
cd backend
npm test
```

29 tests (`tests/api.test.js`, `tests/defaults.test.js`, and `tests/workflow.test.js`) run against pure modules and temporary MongoDB instances: NIT-T roll-number parsing/rejections, startup defaults & legacy linear-to-DAG migration, templates, roles, targeting, upload validation, encryption on disk, document access, DAG condition evaluation & colors, Kahn's cycle detection, orphan/dead-end & per-cohort completeness checks, Hostel Vacation conditional routing (Year 1 vs Year 2 privacy), parallel diamond fan-out + AND-join, correction pausing pending siblings without resetting approved branches, rejection cancelling remaining branches, stale decisions (including parallel final-approval race), analytics and account removal.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `JWT_SECRET` | Signs login tokens (32+ characters) | required |
| `JWT_EXPIRES_IN` | Session length | `8h` |
| `ADMIN_ID`, `ADMIN_PASSWORD` | First admin, created only if none exists | required on first run |
| `SEED_PASSWORD` | Password for demo accounts | needed for seeding |
| `MASTER_KEY_FILE` (or `MASTER_KEY`) | 32-byte encryption key as 64 hex characters | required |
| `MONGO_URI` | Database address (local runs) | `mongodb://127.0.0.1:27017/spiderforms` |
| `MONGO_ROOT_USER`, `MONGO_ROOT_PASSWORD` | Database login (Docker) | required for Docker |
| `APP_PORT` | Website port (Docker) | `8080` |
| `PORT` | API port (local runs; the Vite proxy expects 5000) | `5000` |
| `UPLOAD_DIR` | Encrypted files, relative to `backend/` | `uploads` |
| `TIME_ZONE` | Day grouping in the trend chart | `Asia/Kolkata` |
| `ACADEMIC_YEAR_START` | Optional override for academic start year (e.g. `2026`) | July-cutoff from system date |

## Architecture

```
Browser ──> nginx (React build)  ──/api──>  Express API ──> MongoDB        (volume: mongo-data)
            [Vite dev server locally]            │
                                                 ├──> encrypted files      (volume: uploads)
                                                 └──< master key           (Docker secret)
```

```
backend/src/
  config/       environment and database connection
  models/       User, Form, Application, Document
  routes/       every endpoint and the role allowed to call it
  middleware/   authentication, upload limits, error handling
  controllers/  read the request, call services, send the response
  services/     business rules: workflow, workflowGraph, workflowCondition, access, encryption, validation, analytics, rollNumber, defaults, formTemplates
  scripts/      demo data, local database runner
frontend/src/
  api/          fetch wrapper
  context/      logged-in user
  pages/        one folder per role
  components/   reusable UI, form/DAG builder (WorkflowEditor, WorkflowNodes) and application pieces (ProgressTracker)
  workflowGraph.js client-side DAG layout, condition colors, simulator and live validation
  rollNumber.js client-side NIT-T roll decoder preview
```

A request flows: **route → auth middleware → controller → service → model**.

Good places to start reading: `routes/index.js`, `services/workflow.js`, `services/access.js`, `services/encryption.js`.

## Workflow (DAG Engine)

A form stores a **Directed Acyclic Graph (DAG)** of approval stages (`nodes` + directed `edges`), built interactively on a React Flow canvas. Nodes are `start`, `end`, a specific office, or `"student_department"`. Directed edges represent dependencies and carry either `"Always"` or safe structured JSON conditions over `year` (`1–4`) and `department` (`in` / `not_in`, `all` / `any`, never `eval()`).

Before a form is saved or published (live in the builder **and** enforced server-side):
- **Cycle detection** (Kahn's algorithm with bidirectional peeling to highlight only the true cycle core)
- **Reachability checks** (every node reachable from `start` and able to reach `end`)
- **Per-cohort completeness verification** (simulates every distinct eligible `(year, department)` group so no student cohort is stranded or hits a dead end)

At submission, the active subgraph for the student's immutable `(year, department)` is resolved and **copied into the application** (`stages` + `edges`). Untaken branches are marked `skipped` (and hidden from skipped offices). Active joins use **AND-join** semantics: a node unlocks once all of its *active* incoming dependencies are `approved`. Multiple parallel nodes can be `pending` simultaneously.

- **Corrections:** already-approved nodes stay `approved`; downstream `waiting` nodes remain paused; the application flips to `correction_requested` so pending sibling branches cannot approve stale edits until the student resubmits.
- **Rejections:** application immediately becomes `rejected` and all remaining `pending`/`waiting` nodes become `cancelled`.
- **Completion:** only the approval that leaves zero `pending`/`waiting` stages completes the application and may attach an optional result document.

Example — **Hostel Vacation / Leave Form**:
- Year 1 student: `Start → Student's Department → Hostel Office → Completed`
- Year 2–4 student: `Start → Hostel Office → Completed` (`Student's Department` is `skipped`)

Every action is appended to the application's history with who, when, stage node ID, and remarks. A resubmission keeps previous answers and marks replaced files instead of deleting them.

## Security

**Document encryption (envelope encryption).** Each file gets a random data key and is encrypted with AES-256-GCM. The data key is then encrypted with the master key and stored with the file's metadata. The master key lives only in the secret file: not in the database, not next to the files. GCM detects tampering. Uploads are held in memory, so plain files are never written to disk.

**Who can read an application and its documents**

| User | Access |
|---|---|
| The student who submitted it | Yes |
| The office that issued the form | Yes |
| Another office in the workflow | Only after the application reaches its stage |
| Other students and offices | No |
| Admin | No (account management only) |

**Upload rules:** PDF, JPG, PNG; 5 MB each; one file per question; 5 file questions per form; both extension and file signature are checked; stored under random names.

**Other:** bcrypt password hashing, role checks on every endpoint, accounts re-checked on every request, type-checked input (blocks query injection), login rate limit, generic login errors, database not exposed outside Docker, API container runs as a non-root user.

## Design decisions and assumptions

- NIT-T B.Tech roll numbers follow `DDD1YYSSS` (9 digits: 3-digit department code `101`–`114`, `1` for B.Tech, 2-digit admission year `YY`, 3-digit serial). Department and current year (1–4) are extracted at signup; graduated (`YY=22` in 2026) and future batches are rejected.
- One account per department/office, stored in the same collection as other users with a `role`. Standard departments and offices are auto-bootstrapped once on startup.
- "Remove" deactivates an account so history stays intact. It is refused while unfinished applications or open forms depend on it.
- A student can have one application *in progress* per form unless the form allows several. After completion or rejection they may apply again.
- Questions and workflow are locked after the first submission. Status and deadline can still change.
- Closing a form or passing its deadline stops new applications, not corrections to existing ones.
- Only the final stage can attach a result document.
- Stages and conditional edges are stored as a DAG (`workflow.nodes` + `workflow.edges`) and snapshotted onto each application (`stages` + `edges`) so in-flight applications stay isolated from later edits or office removals.
- Conditions inspect student `year` and `department` only (immutable account fields), so resubmitting corrected answers never changes an application's route.
- Joins use AND-join semantics over *active* incoming edges (conditional bypass paths like Hostel Vacation mark the untaken branch `skipped` so downstream nodes never stall).

## Edge cases handled

- Double-click or parallel submission: a unique database index allows only one.
- Two decisions from stale tabs: version check, the second gets "reload and try again".
- An office acting out of turn, or opening an application it has not reached: refused.
- Fake, empty, oversized or unexpected files: rejected before anything is stored.
- Failure while saving: already written files are removed.
- A workflow office that was removed after a form was closed and reopened: submission is refused with a message.
- Expired or deactivated sessions: the user is sent back to login.

## Known limitations

- Anyone can register any unused roll number; there is no email or institute verification.
- No password reset or password change, and students cannot edit their year or department.
- No notifications; users see changes when they open or reload a page.
- No pagination. Lists and analytics load all matching records.
- The login token is kept in `localStorage`, so it relies on the app having no script-injection flaws.
- No master key rotation tool.
- HTTPS is not configured; put a TLS proxy in front before any real deployment. Docker publishes the site on this computer only.
- Files are not virus-scanned.
- Automated tests cover the API, not the React components.

## Verification status

| Item | Status |
|---|---|
| Backend tests (29: API + defaults migration + DAG unit tests) | Passed |
| Frontend production build | Passed |
| Browser walkthrough of all three roles, desktop and 375px phone width | Done on initial release (screenshots in `docs/screenshots`) |
| Docker Compose on Windows 11 (Docker 29): build, health checks, demo seed, 4.9 MB upload through nginx, encrypted files on the volume, access refusal, data intact after `down` and `up` | Passed |
