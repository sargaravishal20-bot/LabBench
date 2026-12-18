# LabBench — Computer Lab Asset & Fault Register

Role-based computer lab asset tracker built for college labs with QR fault reporting, duplicate-ticket protection, external vendor gate-pass tracking, and HOD maintenance reports.

## Architecture

- **Backend**: Python 3.14, FastAPI, SQLAlchemy 2.0, PyJWT + bcrypt, `qrcode[pil]`, `openpyxl`, `reportlab`
- **Database**: SQLite (local dev) -> Neon PostgreSQL (production via `DATABASE_URL`)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, Recharts, Lucide Icons

## Run Locally

### 1. Backend
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
API docs: http://127.0.0.1:8000/docs

### 2. Frontend
```powershell
cd frontend
npm run dev
```
App URL: http://localhost:5173

## Demo Accounts (Seeded Automatically)
- **Lab Assistant**: `assistant@college.edu` / `staff123`
- **Admin (HOD)**: `hod@college.edu` / `admin123`
- **Student**: `student@college.edu` / `student123`

## Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
