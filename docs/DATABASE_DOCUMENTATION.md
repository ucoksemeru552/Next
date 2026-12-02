# Next · Kampus Match — Database & System Assignment Documentation

## 1. System Overview & Architecture

**Next (Kampus Match)** is a full-stack mobile-first dating web application built with:
- **Frontend**: Vanilla JavaScript + HTML5 + Tailwind CSS + WebSockets (`public/index.html`, `public/app.js`, `public/style.css`)
- **Backend**: Node.js + Express (`server/index.js`, `server/routes/*.js`) with JWT HTTP-only cookie authentication (`bcryptjs` + `jsonwebtoken`), `multer` file uploads, and native `ws` WebSockets
- **Database**: MariaDB / InnoDB (`Farrel_NextDB`) via `mysql2/promise` connection pooling and `AsyncLocalStorage` transaction wrapper (`server/db.js`)

---

## 2. Entity-Relationship Diagram (ERD)

The complete ERD diagram is saved as an image at `docs/database-erd.png`.

![Database ERD](./database-erd.png)

---

## 3. Relationships & Cardinality Summary

| Relationship | Cardinality | Foreign Keys | Delete Rule | Purpose |
|---|---|---|---|---|
| `users` → `photos` | `1 : N` | `photos.user_id → users.id` | `ON DELETE CASCADE` | Each user can upload up to 6 ordered profile/interest photos |
| `users` ↔ `interests` (via `user_interests`) | `M : N` | `user_interests.user_id → users.id`, `user_interests.interest_id → interests.id` | `ON DELETE CASCADE` | Users select/import multiple interest tags; tags are shared across users |
| `users` ↔ `users` (via `swipes`) | `M : N` (Self-Ref) | `swipes.swiper_id → users.id`, `swipes.swipee_id → users.id` | `ON DELETE CASCADE` | Records whether user A liked (`1`) or passed (`0`) user B |
| `users` ↔ `users` (via `matches`) | `M : N` (Canonical Pair) | `matches.user1_id → users.id`, `matches.user2_id → users.id` | `ON DELETE CASCADE` | Created when both users swipe `liked = 1`; canonical order `user1_id < user2_id` prevents duplicate match rows |
| `matches` → `messages` | `1 : N` | `messages.match_id → matches.id` | `ON DELETE CASCADE` | Each match thread contains ordered chat messages |
| `users` → `messages` | `1 : N` | `messages.sender_id → users.id` | `ON DELETE CASCADE` | Identifies which user sent each message |

---

## 4. Data Dictionary

### 4.1 `users` (Core Entity)
Stores account credentials, identity, preferences, and profile metadata.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | — | Unique user identifier |
| `username` | `VARCHAR(60)` | `UNIQUE, NULL` | `NULL` | Unique `@handle` displayed on For You & Profile |
| `email` | `VARCHAR(191)` | `NOT NULL, UNIQUE` | — | Account email used for registration/login |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | — | `bcryptjs` salted password hash |
| `phone` | `VARCHAR(30)` | `NOT NULL` | `''` | Mobile phone number (`phone cell`) |
| `name` | `VARCHAR(100)` | `NOT NULL` | — | Display name |
| `birthdate` | `VARCHAR(10)` | `NOT NULL` | — | ISO date (`YYYY-MM-DD`) for age filtering (18+) |
| `gender` | `ENUM('man','woman','nonbinary')` | `NOT NULL` | `'nonbinary'` | User's gender identity |
| `interested_in` | `ENUM('man','woman','everyone')` | `NOT NULL` | `'everyone'` | Discovery gender preference |
| `user_type` | `VARCHAR(60)` | `NOT NULL` | `''` | Personality/vibe tag (`Manly`, `Girly`, `Musician`, etc.) |
| `bio` | `TEXT` | `NOT NULL` | — | Short profile biography (up to 500 chars) |
| `job` | `VARCHAR(120)` | `NOT NULL` | `''` | Major, role, or occupation |
| `location` | `VARCHAR(120)` | `NOT NULL` | `''` | Campus or city |
| `age_min` | `INT` | `NOT NULL` | `18` | Minimum preferred candidate age |
| `age_max` | `INT` | `NOT NULL` | `99` | Maximum preferred candidate age |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Account creation timestamp |

### 4.2 `photos`
Stores uploaded file references (`uploads/`) or external URLs ordered per user.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | — | Photo record ID |
| `user_id` | `INT` | `NOT NULL, FK → users.id (CASCADE), INDEX(user_id, position)` | — | Owner of the photo |
| `filename` | `VARCHAR(500)` | `NOT NULL` | — | Stored filename or full image URL |
| `position` | `INT` | `NOT NULL` | `0` | Carousel order (`0` = primary avatar) |

### 4.3 `interests`
Normalized lookup dictionary of distinct interest tags (lowercased).

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | — | Interest ID |
| `name` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | — | Normalized interest tag (e.g., `coffee`, `music`, `hiking`) |

### 4.4 `user_interests` (Junction Table)
Resolves the many-to-many relationship between `users` and `interests`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `user_id` | `INT` | `PRIMARY KEY (part 1), FK → users.id (CASCADE)` | User reference |
| `interest_id` | `INT` | `PRIMARY KEY (part 2), FK → interests.id (CASCADE), INDEX` | Interest reference |

### 4.5 `swipes`
Tracks every directional swipe decision from one user to another.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `swiper_id` | `INT` | `PRIMARY KEY (part 1), FK → users.id (CASCADE)` | — | User performing the swipe |
| `swipee_id` | `INT` | `PRIMARY KEY (part 2), FK → users.id (CASCADE)` | — | Candidate being swiped |
| `liked` | `TINYINT(1)` | `NOT NULL` | — | `1` = Like (right swipe), `0` = Pass (left swipe) |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Swipe timestamp |

### 4.6 `matches`
Represents confirmed mutual matches where both users swiped `liked = 1`.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | — | Match / conversation thread ID |
| `user1_id` | `INT` | `NOT NULL, FK → users.id (CASCADE), UNIQUE(user1_id, user2_id)` | — | Smaller user ID (`LEAST(a, b)`) |
| `user2_id` | `INT` | `NOT NULL, FK → users.id (CASCADE), UNIQUE(user1_id, user2_id)` | — | Larger user ID (`GREATEST(a, b)`) |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Match creation timestamp |

### 4.7 `messages`
Stores chat messages within each match along with delivery/read state.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | — | Message ID |
| `match_id` | `INT` | `NOT NULL, FK → matches.id (CASCADE), INDEX(match_id, id)` | — | Match thread reference |
| `sender_id` | `INT` | `NOT NULL, FK → users.id (CASCADE)` | — | User who sent the message |
| `body` | `TEXT` | `NOT NULL` | — | Message content (max 1000 chars) |
| `is_read` | `TINYINT(1)` | `NOT NULL` | `0` | `0` = unread (`✓`), `1` = read (`✓✓`) |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Sent timestamp |

---

## 5. Normalization Justification (Up to 3NF)

1. **First Normal Form (1NF)**: Every attribute holds atomic values. Repeating groups such as user photos and interest tags are stored in separate child/junction tables (`photos`, `user_interests`) rather than comma-separated strings.
2. **Second Normal Form (2NF)**: In composite-key tables (`user_interests(user_id, interest_id)` and `swipes(swiper_id, swipee_id)`), non-key attributes (`swipes.liked`, `swipes.created_at`) depend on the entire composite primary key—not just a subset.
3. **Third Normal Form (3NF)**: Every non-key column depends solely on the primary key of its table. Interest names live exclusively in `interests(id, name)` so renaming or counting tags causes zero update anomalies across `users`.

---

## 6. Key Application SQL Queries

### 6.1 Discovery Feed with Shared-Interest Priority Ranking
Filters eligible candidates by mutual gender preference, age range, existing photo, and un-swiped status, ranking candidates with the most shared interests first:
```sql
SELECT u.*,
  (SELECT COUNT(*)
   FROM user_interests a
   JOIN user_interests b ON a.interest_id = b.interest_id
   WHERE a.user_id = u.id AND b.user_id = ?) AS shared
FROM users u
WHERE u.id <> ?
  AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.swiper_id = ? AND s.swipee_id = u.id)
  AND (? = 'everyone' OR u.gender = ?)
  AND (u.interested_in = 'everyone' OR u.interested_in = ?)
  AND u.birthdate <= ? AND u.birthdate > ?
  AND EXISTS (SELECT 1 FROM photos p WHERE p.user_id = u.id)
ORDER BY shared DESC, RAND()
LIMIT 20;
```

### 6.2 Mutual Match Detection
When `me` likes `target`, check for reciprocal `liked = 1` and insert a canonical `(user1_id < user2_id)` row:
```sql
INSERT INTO swipes (swiper_id, swipee_id, liked)
VALUES (?, ?, 1)
ON DUPLICATE KEY UPDATE liked = VALUES(liked), created_at = UTC_TIMESTAMP();

SELECT 1 FROM swipes WHERE swiper_id = ? AND swipee_id = ? AND liked = 1;

INSERT IGNORE INTO matches (user1_id, user2_id) VALUES (?, ?);
```

### 6.3 Chat Inbox with Unread Counts & Last Message Preview
```sql
SELECT m.id, m.created_at,
  CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END AS other_id,
  lm.body AS last_body, lm.sender_id AS last_sender, lm.is_read AS last_is_read, lm.created_at AS last_at,
  (SELECT COUNT(*) FROM messages um WHERE um.match_id = m.id AND um.sender_id <> ? AND um.is_read = 0) AS unread_count
FROM matches m
LEFT JOIN messages lm ON lm.id = (SELECT MAX(id) FROM messages WHERE match_id = m.id)
WHERE m.user1_id = ? OR m.user2_id = ?
ORDER BY COALESCE(lm.created_at, m.created_at) DESC;
```

---

## 7. API Endpoints Summary

- **Auth (`/api/auth`)**: `POST /register`, `POST /login`, `POST /logout`, `GET /me`
- **Profile (`/api/profile`)**: `GET /`, `PUT /`, `POST /avatar`, `POST /photos`, `DELETE /photos/:id`, `PUT /photos/order`, `PUT /interests`
- **Interests (`/api/interests`)**: `GET /popular`, `POST /custom`, `POST /upload-file` (`.txt`/`.csv`/`.json`), `POST /showcase` (multipart photo + interest tag)
- **Discover (`/api/discover`)**: `GET /` (`?type=`, `?interest=`, `?q=`), `POST /swipe`, `POST /rewind`, `POST /reset-deck`
- **Matches & Chat (`/api/matches`)**: `GET /`, `GET /:id`, `POST /:id/messages`, `DELETE /:id`
- **WebSocket (`/ws`)**: Authenticated via JWT cookie; pushes real-time `match`, `message`, `typing`, `read`, and `unmatch` events.
