# Job Tracker

A local job application tracker built with Node.js (Express) + React. Uses a CSV file as the database.

---

## Project Structure

```
job-tracker/
├── backend/
│   ├── server.js        # Express API server
│   ├── package.json
│   └── jobs.csv         # Auto-created on first run
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── App.js
    │   ├── App.css
    │   └── index.js
    └── package.json
```

---

## Setup & Running

### Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)

### 1. Start the Backend

```bash
cd backend
npm install
npm start
```

The API will run at **http://localhost:3001**

### 2. Start the Frontend (in a new terminal)

```bash
cd frontend
npm install
npm start
```

The app will open at **http://localhost:3000**

---

## Features

- **Add** new job applications via a modal form
- **Edit** any existing application inline
- **Delete** applications with confirmation
- **Filter** by status (Applied, Interview Scheduled, Interview Completed, Offer, Rejected)
- **Search** by company name
- **Sort** by company name, date, or status
- Stats bar showing counts per status
- Data persisted to `backend/jobs.csv`

---

## API Endpoints

| Method | Endpoint         | Description           |
|--------|------------------|-----------------------|
| GET    | /api/jobs        | List all jobs         |
| GET    | /api/jobs?status=applied | Filter by status |
| POST   | /api/jobs        | Add a new job         |
| PUT    | /api/jobs/:id    | Update a job          |
| DELETE | /api/jobs/:id    | Delete a job          |

---

## CSV Format

The `jobs.csv` file is created automatically and uses these columns:

```
id,company,date,status,notes
```

You can also edit this file directly — just keep the header row intact.
