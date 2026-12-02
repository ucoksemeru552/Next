# Kampus Match

A web application for matching university students. Users create a profile, browse other students, express interest, and are matched when the interest is mutual. An admin panel is included for moderation.

## Features

- Registration and login with JWT cookie sessions
- Profiles with bio, job, location and up to 6 photos
- Discovery feed filtered by gender preference
- Interest and match system
- Admin dashboard for managing users
- Installable as a PWA (web manifest and service worker)

## Tech stack

- Node.js, Express
- MariaDB / MySQL
- Vanilla JavaScript frontend (public/)
- pm2 for process management

## Project structure

    server/
      index.js       Entry point
      config.js      Environment and app configuration
      db.js          Database connection and schema setup
      auth.js        JWT helpers
      seed.js        Demo data
      routes/        auth, profile, discover, interests, matches, admin
    public/          Frontend (user app and admin panel)
    docs/            Database documentation, ERD and schema.sql

## Requirements

- Node.js 18 or later
- MariaDB 10.5+ or MySQL 8+

## Setup

Clone the repository and install dependencies:

    git clone https://github.com/ucoksemeru552/Next.git
    cd Next
    npm install

Create a database and a user with access to it, then add a .env file in the project root:

    DB_HOST=127.0.0.1
    DB_PORT=3306
    DB_USER=your_db_user
    DB_PASSWORD='your_db_password'
    DB_NAME=your_db_name

Quote the password if it contains # or other special characters.

Start the server:

    node server/index.js

Tables are created automatically on first start. The full schema is also in docs/schema.sql.

To load demo data (optional):

    node server/seed.js

## Production

The app runs under pm2:

    pm2 start server/index.js --name next-kampus-match
    pm2 save

Uploaded photos are stored in uploads/ and runtime data in data/. Both are excluded from version control and should be backed up separately.

## Documentation

Database design, tables and relationships are described in docs/DATABASE_DOCUMENTATION.md. The ER diagram is docs/database-erd.png.

## Author

Dio Nugroho
