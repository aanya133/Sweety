# Sweety – Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking application built using React, Node.js, Express and PostgreSQL.

It allows users to maintain a personal record of their blood glucose readings, manage daily entries and view reports based on their recorded data.

The application is designed to make tracking and reviewing glucose readings simple and organised.

## Features

### User Authentication
- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Users can access only their own readings.

### Glucose Reading Management
- Add, view, edit and delete glucose readings.
- Four daily reading slots:
  - Morning fasting
  - After breakfast
  - After lunch
  - After dinner
- One reading per slot per day.
- Maximum of four readings per day.
- Glucose values must be whole numbers between 40 and 600 mg/dl.
- Future dates are not allowed.

### Reports
- Daily report for a selected date.
- Month-to-date report.
- Previous calendar month report.
- Highest, lowest and average glucose readings.
- Total number of readings.
- Daily report includes individual readings and their time slots.

## Technologies Used

**Frontend**
- React
- Vite
- CSS

**Backend**
- Node.js
- Express.js
- PostgreSQL
- JSON Web Token (JWT)
- bcrypt

**Testing**
- Node.js built-in test runner
- Supertest

## Demo Account

You can use the following credentials to explore the application:

- **Email:** demo@sweety.com
- **Password:** Demo@12345

To create the demo account and sample readings, run:

```bash
cd server
npm run seed

## Project Structure

```text
sweety/
│
├── client/
│   ├── public/
│   └── src/
│
├── server/
│   ├── middleware/
│   ├── routes/
│   ├── tests/
│   ├── db.js
│   ├── server.js
│   └── .env.example
│
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

Make sure the following are installed:

- Node.js
- npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd sweety
```

### 2. Database Setup

Open PostgreSQL or pgAdmin and create a database named:

```sql
CREATE DATABASE sweety_db;
```

Connect to `sweety_db` and create the users table:

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Create the readings table:

```sql
CREATE TABLE readings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reading_date DATE NOT NULL,
    slot VARCHAR(30) NOT NULL,
    glucose_level INTEGER NOT NULL CHECK (glucose_level BETWEEN 40 AND 600),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT valid_slot CHECK (
        slot IN (
            'Morning fasting',
            'After breakfast',
            'After lunch',
            'After dinner'
        )
    ),

    CONSTRAINT unique_user_reading
    UNIQUE (user_id, reading_date, slot)
);
```

### 3. Backend Setup

Open a terminal:

```bash
cd server
npm install
```

Create a `.env` file inside the server folder using `.env.example` as a reference.

Configure your local database credentials and JWT secret:

```env
PORT=5000

DB_USER=postgres
DB_HOST=localhost
DB_NAME=sweety_db
DB_PASSWORD=your_postgresql_password
DB_PORT=5432

JWT_SECRET=your_secure_random_secret
```

Start the backend:

```bash
npm run dev
```

The API will run at:

```text
http://localhost:5000
```

### 4. Frontend Setup

Open another terminal from the project root:

```bash
cd client
npm install
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

## Running Tests

The backend includes automated API tests using Node.js and Supertest.

From the server directory, run:

```bash
npm test
```

The tests cover:

- User registration.
- Successful login.
- Invalid login credentials.
- Adding glucose readings.
- Fetching readings.
- Glucose value validation.
- Duplicate reading prevention.
- Daily reading limit.
- Daily reports.
- Updating readings.
- Deleting readings.

## Assumptions and Improvements

- Glucose readings are entered manually by users after checking their glucose levels using their own measuring device.
- The application stores and organises readings; it does not measure blood glucose.
- Each user has a maximum of four readings per day, one for each predefined time slot.
- Glucose values are stored in mg/dl.
- Users can view and manage only their own records.
- Future dates are not accepted.
- The application is intended for record-keeping and does not provide medical diagnosis or treatment recommendations.

## Future Improvements

Possible improvements include:

- Visual charts for glucose trends.
- Pagination for reading history.
- Exporting reports.
- Doctor access with user permission.
- Reminder notifications.

---

**Sweety – Blood Glucose Tracker**

Built as a Junior Full Stack Developer assessment project.