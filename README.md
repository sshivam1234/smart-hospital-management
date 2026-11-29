# Smart Hospital Management System (Learning Demo)

A starter full-stack app using React + Vite, Node.js + Express, and MySQL.

## Features included
- Patient/doctor registration and login (JWT + bcrypt)
- Doctor directory
- Patient appointment requests
- Doctor appointment status updates
- Medical record listing (doctor can create records through API)
- Prescription creation/listing through API
- Admin summary API
- Responsive dashboard UI

## Requirements
- Node.js 20+
- MySQL 8+
- npm

## 1. Create database
Run `database/schema.sql` in MySQL Workbench or:
```bash
mysql -u root -p < database/schema.sql
```

## 2. Backend setup
```bash
cd backend
npm install
```
Copy `.env.example` to `.env` and set your MySQL password and a long random JWT_SECRET.
```bash
npm run dev
```
Backend runs at http://localhost:5000. Health check: http://localhost:5000/api/health

## 3. Create test accounts
Register a patient using the frontend.
Register a doctor using the frontend, then add doctor profile in MySQL:
```sql
INSERT INTO doctors (user_id, specialization, qualification)
SELECT id, 'General Physician', 'MBBS'
FROM users WHERE email = 'doctor@example.com';
```
To create a learning/demo admin, register an account and promote it:
```sql
UPDATE users SET role='admin' WHERE email='admin@example.com';
```
Log out and log in again after changing a role so the JWT contains the new role.

## 4. Frontend setup
In another terminal:
```bash
cd frontend
npm install
```
Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000
```
Then:
```bash
npm run dev
```
Open the URL Vite prints (usually http://localhost:5173).

## Important limitations
- This is a learning starter, not a production-ready healthcare system.
- Use synthetic/demo patient data only. Do not enter real patient medical information.
- No medical advice or clinical decision support is provided.
- Before production: add audit logging, strict validation, rate limiting, secure cookies/token lifecycle, password reset, MFA, backups, encryption/key management, least-privilege access, consent/privacy controls, and security testing.
- File uploads/S3 integration, admin management UI, pagination, and detailed doctor/patient workflows are not included yet.
- Never commit `.env` or secrets to Git.
