# 🚀 DevForge

> A developer productivity platform to track coding journey, learning progress, goals, and personal growth.

## 📌 Overview

DevForge is a full-stack developer productivity application built for programmers who want to maintain their learning journey in a structured way. Users can record daily learning activities, track coding hours, manage goals, maintain streaks, earn XP, and analyze their development progress through dashboards and analytics.

The main focus of this project is to build a production-style application with a scalable backend architecture, authentication system, database design, REST APIs, and a modern React frontend.

---

# ✨ Features

## 🔐 Authentication

- User Registration
- User Login
- JWT Authentication
- Protected Routes
- Password Hashing using bcrypt
- Persistent Login Session

---

# 📖 Learning Diary

Users can maintain their daily developer journal.

Features:

- Create learning entries
- Update entries
- Delete entries
- View all learning history
- Search entries
- Filter by language
- Filter by difficulty
- Filter by mood
- Sort entries
- Pagination

Each entry contains:

```
Title
Description
Programming Language
Difficulty
Coding Hours
Mood
Tags
Resources
XP Earned
Created Date
```

---

# ⏱ Coding Time Tracker

Track coding productivity.

Provides:

- Daily coding hours
- Weekly coding hours
- Monthly coding hours
- Total learning time

---

# 🔥 Streak System

Tracks developer consistency.

Features:

- Current coding streak
- Longest streak
- Last active date

Example:

```
🔥 Current Streak: 14 Days

🏆 Longest Streak: 45 Days
```

---

# ⭐ XP & Level System

Users earn XP based on their learning activities.

Example:

| Difficulty | XP    |
| ---------- | ----- |
| Easy       | 10 XP |
| Medium     | 20 XP |
| Hard       | 40 XP |

Levels automatically increase according to XP.

---

# 🎯 Goal Management

Users can create and manage learning goals.

Examples:

- Learn Node.js
- Complete MongoDB
- Build REST APIs
- Learn System Design

Features:

- Create goals
- Update progress
- Set deadlines
- Track completion status

---

# 📊 Dashboard

Main productivity overview.

Displays:

- Current Level
- Total XP
- Coding Hours
- Learning Entries
- Current Streak
- Recent Activities
- Weekly Progress

---

# 📈 Analytics

Provides developer insights.

Includes:

- Coding hours graph
- Language usage
- Difficulty distribution
- Monthly learning growth
- Productivity trends

Charts created using:

- Recharts / Chart.js

---

# 👤 User Profile

Profile contains:

- Name
- Email
- Bio
- GitHub Profile
- LinkedIn Profile
- Favorite Programming Stack
- Experience Level
- Avatar

---

# 🖥️ Frontend Pages

The React frontend contains:

## Public Pages

```
Landing Page
Login Page
Register Page
```

---

## Private Pages

```
Dashboard

Learning Diary

Create Diary

Diary Detail/Edit

Goals

Analytics

Profile
```

---

# 🛠 Tech Stack

## Frontend

- React.js
- Vite
- Tailwind CSS
- React Router
- Axios
- Context API
- Recharts

---

## Backend

- Node.js
- Express.js

---

## Database

- MongoDB
- Mongoose

---

## Authentication

- JWT
- bcrypt

---

## Development Tools

- Git
- GitHub
- Postman
- VS Code

---

# 📂 Project Structure

```
DevForge/

│
├── backend/
│
│   ├── src/
│   │
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── diary.controller.js
│   │   ├── goal.controller.js
│   │   ├── profile.controller.js
│   │   └── stats.controller.js
│   │
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── validator.js
│   │
│   ├── models/
│   │   ├── User.js
│   │   ├── Diary.js
│   │   └── Goal.js
│   │
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── diary.routes.js
│   │   ├── goal.routes.js
│   │   ├── profile.routes.js
│   │   └── stats.routes.js
│   │
│   ├── services/
│   │   ├── streak.service.js
│   │   ├── xp.service.js
│   │   └── stats.service.js
│   │
│   └── server.js
│
│
└── frontend/

    ├── src/
    │
    ├── components/
    │
    ├── pages/
    │
    ├── api/
    │
    ├── context/
    │
    ├── hooks/
    │
    └── App.jsx

```

---

# 🌐 API Endpoints

## Authentication

```
POST /api/auth/register

POST /api/auth/login
```

---

## Diary

```
POST    /api/diary

GET     /api/diary

GET     /api/diary/:id

PUT     /api/diary/:id

DELETE  /api/diary/:id
```

---

## Goals

```
POST    /api/goals

GET     /api/goals

PUT     /api/goals/:id

DELETE  /api/goals/:id
```

---

## Dashboard & Analytics

```
GET /api/dashboard

GET /api/stats
```

---

## Profile

```
GET /api/profile

PUT /api/profile
```

---

# 🔒 Security Features

- JWT Authentication
- Password Hashing
- Input Validation
- Protected Routes
- Error Handling
- Environment Variables

---

# 🚀 Future Improvements

- AI-based learning suggestions
- Email reminders
- Weekly progress reports
- Real-time notifications
- Redis caching
- Background jobs
- Docker support
- AWS Deployment
- Unit Testing
- Swagger API Documentation

---

# 🎯 Learning Goals Behind This Project

This project focuses on learning real-world software development concepts:

- REST API Design
- Backend Architecture
- Authentication
- Database Modeling
- Full Stack Communication
- State Management
- Deployment
- Scalable Code Structure

---

# 👨‍💻 Author

Built by **Tushar Singh**

A full-stack project focused on becoming a backend-oriented developer.
