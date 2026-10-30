# Doctor Appointment App

MERN stack doctor appointment system with patient, doctor, and admin roles.

- Frontend: React 18 (Create React App) on http://localhost:3000
- Backend: Node/Express on http://localhost:5000
- Database: MongoDB

## Features

- Patient registration and login
- Doctor listing with search and specialization filter
- Appointment booking with available-day and time-slot validation
- Appointment status flow: pending, approved, rejected, completed, cancelled
- Doctor and patient appointment views with status filters
- In-app notifications with deep links to the matching appointment filter
- Admin dashboard for doctor applications and all appointments
- Doctor profile with schedule, blood group, and family disease details

## Requirements

- Node.js 18 or newer
- MongoDB running locally (or a MongoDB Atlas connection string)

## Setup

### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
```

Edit `backend/.env` and set `MONGO_URI` and `SESSION_SECRET`.

```bash
npm run seed
npm start
```

Backend runs on http://localhost:5000.

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm start
```

Frontend runs on http://localhost:3000.

## Seed accounts

| Role   | Email               | Password  |
| ------ | ------------------- | --------- |
| Admin  | admin@doctorapp.com | admin123  |

Doctors and patients can be registered from the app.

## Project structure

```
backend/
  config/        database connection
  controllers/   request handlers
  middleware/    auth and role guards
  models/        Mongoose schemas
  routes/        API routes
  seed.js        seed data
  server.js      Express entry point
frontend/
  src/
    components/  shared UI components
    context/     authentication context
    pages/       route pages
    services/    API client
    App.js       routes
```

## API base URL

The frontend calls `http://localhost:5000/api`. To use a different backend host, update the base URL in `frontend/src/services/api.js`.
