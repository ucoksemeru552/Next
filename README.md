# Kampus Match

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MariaDB](https://img.shields.io/badge/MariaDB-003545?logo=mariadb&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8)

A campus dating app. Students build a profile, discover people nearby, send interest, and get matched when it goes both ways.

## Features

- Profiles with bio, job, location and up to 6 photos
- Discovery feed based on gender preference
- Mutual interest matching
- Admin panel for user management and moderation
- Installable as a PWA on mobile and desktop

## Getting started

    git clone https://github.com/ucoksemeru552/Next.git
    cd Next
    npm install
    node server/index.js

The app starts on the port shown in the console. Database settings are defined in server/config.js.

Optional demo data:

    node server/seed.js

## Project structure

    server/    API, authentication and database layer
    public/    Web client and admin panel
    docs/      Database documentation, ERD and schema

## Documentation

See docs/DATABASE_DOCUMENTATION.md for the data model and docs/database-erd.png for the ER diagram.

## Author

Dio Nugroho
