-- ============================================================================
-- Next · Kampus Match — MariaDB / InnoDB Database Schema
-- Database: Farrel_NextDB
-- Charset:  utf8mb4
-- ============================================================================

CREATE DATABASE IF NOT EXISTS Farrel_NextDB
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE Farrel_NextDB;

-- 1. Core Users Table
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(60)  NULL UNIQUE,
  email         VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(30)  NOT NULL DEFAULT '',
  name          VARCHAR(100) NOT NULL,
  birthdate     VARCHAR(10)  NOT NULL,
  gender        ENUM('man','woman','nonbinary') NOT NULL DEFAULT 'nonbinary',
  interested_in ENUM('man','woman','everyone')  NOT NULL DEFAULT 'everyone',
  user_type     VARCHAR(60)  NOT NULL DEFAULT '',
  bio           TEXT         NOT NULL,
  job           VARCHAR(120) NOT NULL DEFAULT '',
  location      VARCHAR(120) NOT NULL DEFAULT '',
  age_min       INT          NOT NULL DEFAULT 18,
  age_max       INT          NOT NULL DEFAULT 99,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. User Photos (1:N with users)
CREATE TABLE IF NOT EXISTS photos (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  user_id  INT NOT NULL,
  filename VARCHAR(500) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  INDEX idx_photos_user (user_id, position),
  CONSTRAINT fk_photos_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Interests Lookup Table
CREATE TABLE IF NOT EXISTS interests (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. User-Interests Junction Table (resolves M:N between users & interests)
CREATE TABLE IF NOT EXISTS user_interests (
  user_id     INT NOT NULL,
  interest_id INT NOT NULL,
  PRIMARY KEY (user_id, interest_id),
  INDEX idx_ui_interest (interest_id),
  CONSTRAINT fk_ui_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ui_interest
    FOREIGN KEY (interest_id) REFERENCES interests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Swipes (Self-referencing M:N swipe decisions)
CREATE TABLE IF NOT EXISTS swipes (
  swiper_id  INT NOT NULL,
  swipee_id  INT NOT NULL,
  liked      TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (swiper_id, swipee_id),
  CONSTRAINT fk_swipes_swiper
    FOREIGN KEY (swiper_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_swipes_swipee
    FOREIGN KEY (swipee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Mutual Matches (Canonical user1_id < user2_id pair)
CREATE TABLE IF NOT EXISTS matches (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user1_id   INT NOT NULL,
  user2_id   INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match_pair (user1_id, user2_id),
  CONSTRAINT fk_matches_u1
    FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_u2
    FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Real-Time Chat Messages (1:N with matches & users)
CREATE TABLE IF NOT EXISTS messages (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  match_id   INT NOT NULL,
  sender_id  INT NOT NULL,
  body       TEXT NOT NULL,
  is_read    TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_messages_match (match_id, id),
  CONSTRAINT fk_messages_match
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
