const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { AsyncLocalStorage } = require('async_hooks');
const { DB_CONFIG } = require('./config');

const pool = mysql.createPool({
  ...DB_CONFIG,
  dateStrings: true,
});

const txStorage = new AsyncLocalStorage();

function getExecutor() {
  return txStorage.getStore() || pool;
}

function normalizeParams(params) {
  if (params.length === 1 && Array.isArray(params[0])) {
    return params[0];
  }
  return params;
}

const SCHEMA_TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(60)  NULL UNIQUE,
    email         VARCHAR(191) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone         VARCHAR(30)  NOT NULL DEFAULT '',
    name          VARCHAR(100) NOT NULL,
    birthdate     VARCHAR(10)  NOT NULL,
    gender        ENUM('man','woman','nonbinary') NOT NULL DEFAULT 'nonbinary',
    interested_in ENUM('man','woman','everyone') NOT NULL DEFAULT 'everyone',
    user_type     VARCHAR(60)  NOT NULL DEFAULT '',
    bio           TEXT         NOT NULL,
    job           VARCHAR(120) NOT NULL DEFAULT '',
    location      VARCHAR(120) NOT NULL DEFAULT '',
    age_min       INT          NOT NULL DEFAULT 18,
    age_max       INT          NOT NULL DEFAULT 99,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS photos (
    id       INT AUTO_INCREMENT PRIMARY KEY,
    user_id  INT NOT NULL,
    filename VARCHAR(500) NOT NULL,
    position INT NOT NULL DEFAULT 0,
    INDEX idx_photos_user (user_id, position),
    CONSTRAINT fk_photos_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS interests (
    id   INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS user_interests (
    user_id     INT NOT NULL,
    interest_id INT NOT NULL,
    PRIMARY KEY (user_id, interest_id),
    INDEX idx_ui_interest (interest_id),
    CONSTRAINT fk_ui_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_ui_interest FOREIGN KEY (interest_id) REFERENCES interests(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS swipes (
    swiper_id  INT NOT NULL,
    swipee_id  INT NOT NULL,
    liked      TINYINT(1) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (swiper_id, swipee_id),
    CONSTRAINT fk_swipes_swiper FOREIGN KEY (swiper_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_swipes_swipee FOREIGN KEY (swipee_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS matches (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user1_id   INT NOT NULL,
    user2_id   INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_match_pair (user1_id, user2_id),
    CONSTRAINT fk_matches_u1 FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_matches_u2 FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS messages (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    match_id   INT NOT NULL,
    sender_id  INT NOT NULL,
    body       TEXT NOT NULL,
    is_read    TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_messages_match (match_id, id),
    CONSTRAINT fk_messages_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS admins (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(60) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('superadmin','moderator') NOT NULL DEFAULT 'superadmin',
    last_login_at DATETIME NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS reports (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    reporter_id     INT NULL,
    reported_id     INT NOT NULL,
    target_type     ENUM('account','message') NOT NULL DEFAULT 'account',
    message_id      INT NULL,
    match_id        INT NULL,
    message_excerpt VARCHAR(500) NOT NULL DEFAULT '',
    reason          VARCHAR(100) NOT NULL,
    details         TEXT NOT NULL,
    status          ENUM('pending','resolved','dismissed') NOT NULL DEFAULT 'pending',
    admin_note      VARCHAR(255) NOT NULL DEFAULT '',
    resolved_at     DATETIME NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_reports_status (status, created_at),
    CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_reports_reported FOREIGN KEY (reported_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS admin_logs (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    admin_id    INT NULL,
    admin_name  VARCHAR(60) NOT NULL DEFAULT 'admin',
    action      VARCHAR(80) NOT NULL,
    target_type VARCHAR(40) NOT NULL DEFAULT '',
    target_id   INT NULL,
    details     VARCHAR(500) NOT NULL DEFAULT '',
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_admin_logs_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

const SEEDED_TYPES = {
  demo: 'Lover',
  aisha: 'Girly',
  budi: 'Musician',
  citra: 'Perfectionist',
  dimas: 'Manly',
  eka: 'Athlete',
  fajar: 'Funny',
  gita: 'Feminist',
  hana: 'Perfectionist',
  indra: 'Manly',
  jasmine: 'Girly',
  kevin: 'Funny',
  laras: 'Musician',
  maya: 'Athlete',
  nanda: 'Lover',
};

async function ensureColumn(table, column, definition) {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [DB_CONFIG.database, table, column]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

async function initDb() {
  for (const ddl of SCHEMA_TABLES) {
    await pool.query(ddl);
  }
  await ensureColumn('users', 'username', 'username VARCHAR(60) NULL UNIQUE AFTER id');
  await ensureColumn('users', 'phone', "phone VARCHAR(30) NOT NULL DEFAULT '' AFTER password_hash");
  await ensureColumn('users', 'user_type', "user_type VARCHAR(60) NOT NULL DEFAULT '' AFTER interested_in");
  await ensureColumn('users', 'region', "region VARCHAR(80) NOT NULL DEFAULT '' AFTER location");
  await ensureColumn('users', 'is_verified', 'is_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER age_max');
  await ensureColumn('users', 'is_banned', 'is_banned TINYINT(1) NOT NULL DEFAULT 0 AFTER is_verified');
  await ensureColumn('users', 'ban_reason', "ban_reason VARCHAR(255) NOT NULL DEFAULT '' AFTER is_banned");
  await ensureColumn('users', 'is_boosted', 'is_boosted TINYINT(1) NOT NULL DEFAULT 0 AFTER ban_reason');
  await ensureColumn('messages', 'is_read', 'is_read TINYINT(1) NOT NULL DEFAULT 0 AFTER body');
  await ensureColumn('reports', 'target_type', "target_type ENUM('account','message') NOT NULL DEFAULT 'account' AFTER reported_id");
  await ensureColumn('reports', 'message_id', 'message_id INT NULL AFTER target_type');
  await ensureColumn('reports', 'match_id', 'match_id INT NULL AFTER message_id');
  await ensureColumn('reports', 'message_excerpt', "message_excerpt VARCHAR(500) NOT NULL DEFAULT '' AFTER match_id");

  // Seed default superadmin if no admin accounts exist
  const [adminCountRows] = await pool.query('SELECT COUNT(*) AS c FROM admins');
  if (Number(adminCountRows[0]?.c || 0) === 0) {
    const defaultPwd = process.env.ADMIN_PASSWORD || 'AdminNext2026!';
    const hash = await bcrypt.hash(defaultPwd, 10);
    await pool.query(
      'INSERT INTO admins (username, password_hash, role) VALUES (?, ?, ?)',
      ['admin', hash, 'superadmin']
    );
  }

  // Backfill region dari location untuk user lama (location lama berisi nama kota)
  await pool.query("UPDATE users SET region = location WHERE region = '' AND location <> ''");

  // Backfill username and user_type for existing users without overwriting customized values
  const [rows] = await pool.query("SELECT id, email, name, username, user_type FROM users WHERE username IS NULL OR username = '' OR user_type = ''");
  for (const r of rows) {
    const baseHandle = String(r.email || r.name || `user${r.id}`)
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, '')
      .slice(0, 30) || `user${r.id}`;
    if (!r.username) {
      let candidate = baseHandle;
      const [dup] = await pool.query('SELECT id FROM users WHERE username = ? AND id <> ?', [candidate, r.id]);
      if (dup.length > 0) candidate = `${baseHandle}_${r.id}`;
      await pool.query('UPDATE users SET username = ? WHERE id = ?', [candidate, r.id]);
    }
    if (!r.user_type) {
      const assigned = SEEDED_TYPES[baseHandle] || '';
      if (assigned) {
        await pool.query('UPDATE users SET user_type = ? WHERE id = ?', [assigned, r.id]);
      }
    }
  }
}

const db = {
  pool,
  async query(sql, ...params) {
    const [rows] = await getExecutor().query(sql, normalizeParams(params));
    return rows;
  },
  async get(sql, ...params) {
    const [rows] = await getExecutor().query(sql, normalizeParams(params));
    return rows[0];
  },
  async all(sql, ...params) {
    const [rows] = await getExecutor().query(sql, normalizeParams(params));
    return rows;
  },
  async run(sql, ...params) {
    const [result] = await getExecutor().query(sql, normalizeParams(params));
    return {
      lastInsertRowid: result.insertId,
      changes: result.affectedRows,
      insertId: result.insertId,
      affectedRows: result.affectedRows,
    };
  },
  prepare(sql) {
    return {
      get: (...params) => db.get(sql, ...params),
      all: (...params) => db.all(sql, ...params),
      run: (...params) => db.run(sql, ...params),
    };
  },
};

/** Wrap an async function in a MariaDB transaction. */
function tx(fn) {
  return async (...args) => {
    const existing = txStorage.getStore();
    if (existing) {
      return fn(...args);
    }
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await txStorage.run(conn, () => fn(...args));
      await conn.commit();
      return result;
    } catch (err) {
      try { await conn.rollback(); } catch {}
      throw err;
    } finally {
      conn.release();
    }
  };
}

module.exports = { pool, db, tx, initDb };

