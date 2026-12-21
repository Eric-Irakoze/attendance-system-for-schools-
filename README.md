# Teacher Attendance

A full-stack attendance system for Rise to Shine teachers and administrators.

## Project structure

- `backend/` — Express.js API, MySQL access, auth, admin routes
- `frontend/` — React + Vite app for teacher/admin UI

## Quick start

### 1) Create environment files

Copy the sample files and edit the values:

- `backend/.env.example` -> `backend/.env`
- `frontend/.env.example` -> `frontend/.env`

### 2) Setup MySQL database

Create a MySQL database and import the schema:

```bash
mysql -u root -p < backend/schema.sql
```

### 3) Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4) Create the admin account

```bash
cd backend
npm run create-admin
```

### 5) Start the apps

Backend:

```bash
cd backend
npm run dev
```

Frontend:

```bash
cd frontend
npm run dev
```

Then open the frontend in the browser and sign in with the admin user you created.

## Default local URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Notes

- The backend expects a valid `JWT_SECRET` with at least 32 characters.
- Login allows 5 failed attempts per IP within 15 minutes by default. Configure `LOGIN_RATE_LIMIT` and `LOGIN_RATE_WINDOW_MS` in `backend/.env` to change this.
- Login sessions are stored in the database, expire after 24 hours by default, and are revoked on logout. The browser clears its tab-scoped login state when it goes offline.
- Password recovery uses one-time email links. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `backend/.env`; reset links expire after one hour by default.
- For an existing database, apply `backend/migrations/002_auth_sessions.sql` and then `backend/migrations/003_password_recovery.sql` before deploying this version. Set the `teachers.email` value for existing accounts before those users request a recovery link.
- New teacher registrations and admin setup require a recovery email address.
- Teacher registration requires administrator approval before login is allowed. Rejecting a pending request immediately deletes that teacher account and its related records.
- Historical daily, weekly, and monthly reports only include teachers who had registered by the report end date, so staff who joined later are not counted as absent earlier. Apply `backend/migrations/005_teacher_created_at.sql` to existing databases; existing accounts are treated as pre-existing to preserve their historical report eligibility.
- Admin notifications have a separate page reachable from the admin navigation. It shows new teacher requests and approval/rejection decisions, with per-admin read status. Apply `backend/migrations/004_admin_notifications.sql` to existing databases.
- The frontend reads the API URL from `VITE_API_BASE_URL` in the frontend environment file.
- The backend source code is not served by Express. In production, deploy only `frontend/dist` as the static web root and run `backend` as a separate server-side Node service; never publish the repository root or the `backend` folder as static files. API URLs and data sent to the browser remain visible by design.
- The API sends Helmet security headers, allows requests only from the configured `FRONTEND_ORIGIN`, and rate-limits API traffic to 300 requests per IP per 15 minutes by default. Configure `API_RATE_LIMIT` and `API_RATE_WINDOW_MS` as needed.
- In production, set `FRONTEND_ORIGIN` to the exact HTTPS frontend origin. If the API is behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the exact number of proxy hops; leave it at `0` when the service is directly exposed. Do not trust arbitrary forwarded headers.
- Keep MySQL private and reachable only from the backend. Store production credentials in the hosting provider's secret manager, use HTTPS for the frontend and API, and do not put secrets in `VITE_` frontend variables. Default rate limits are process-local; use a shared rate-limit store if you run multiple API instances.
