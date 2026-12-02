# Next · Kampus Match — Full-Stack Dating Web App

A mobile-first full-stack dating web application built with **Node.js**, **Express**, **MariaDB / InnoDB** (`mysql2/promise`), **WebSockets** (`ws`), and **Tailwind CSS** — redesigned to match the pink-and-white **Next** UI.

---

## Screens & Features

- **Login & Register**:
  - Hero portrait login screen (`LOGIN HERE`) supporting `@username` or `email`, `password`, and `phone cell`, plus a `Quick Demo (@demo)` shortcut.
  - Registration screen supporting `username`, `password`, `phone cell`, `email`, and `birthday` (`MM/DD/YYYY` or `YYYY-MM-DD`).
- **For You (Swipe Deck)**:
  - Full-bleed vertical photo cards with top `@username` badge and bottom photo pagination dots.
  - Smooth velocity-aware swipe left (Pass) / swipe right (Like) / double-tap heart gestures.
  - Tap `@username` to expand full profile details (age, bio, major, campus, shared interests).
- **Search / What's Your Type**:
  - Filter candidates by personality/vibe type (`Manly`, `Girly`, `Feminist`, `Musician`, `Funny`, `Perfectionist`, `Lover`, `Athlete`), popular interests, or free-text search.
- **What Type You Are (Interest & Photo Studio)**:
  - Fanned 3-card photo showcase upload (`POST /api/interests/showcase`).
  - Interactive interest pills (`Music`, `Meme`, `Sports`, plus custom interests).
  - Bulk interest import via `.txt`, `.csv`, or `.json` files (`POST /api/interests/upload-file`).
- **Real-Time Chat**:
  - Highlight banner for newly matched users (`Matched with you / Chat Now!!`).
  - Conversations list with unread badges (`new chat ●`) and live read ticks (`✓` / `✓✓`).
  - Instant messaging, typing indicators, and unmatch via WebSockets (`/ws`).
- **Profile**:
  - Primary square avatar upload (`POST /api/profile/avatar`), editable `@username`, birthday, phone, bio, major, campus, and quick demo account switcher.

---

## Getting Started

```powershell
# 1. Install dependencies (if not already installed)
npm install

# 2. Optional: reset & seed demo data into MariaDB (Farrel_NextDB)
npm run seed

# 3. Start the server
npm start
```

Open **[http://localhost:3000](http://localhost:3000)** (best viewed in mobile viewport or phone browser).

---

## Assignment Database Documentation & ERD

- **ERD Diagram (PNG)**: [`docs/database-erd.png`](docs/database-erd.png)
- **Complete Schema DDL**: [`docs/schema.sql`](docs/schema.sql)
- **Full Assignment Documentation (Data Dictionary, 3NF Analysis, SQL Queries, API Reference)**: [`docs/DATABASE_DOCUMENTATION.md`](docs/DATABASE_DOCUMENTATION.md)
