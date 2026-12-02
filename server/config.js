const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');

// Load .env from project root if present
if (fs.existsSync(ENV_FILE)) {
  const lines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Use JWT_SECRET from env, otherwise generate one and persist it so logins survive restarts.
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, '.secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret);
  return secret;
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  ROOT,
  DATA_DIR,
  UPLOAD_DIR,
  DB_FILE: path.join(DATA_DIR, 'app.db'),
  DB_CONFIG: {
    host: process.env.DB_HOST || '10.33.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'Farrel_Next_User',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'Farrel_NextDB',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  },
  JWT_SECRET: loadSecret(),
  MAX_PHOTOS: 6,
  MAX_INTERESTS: 15,
  GENDERS: ['man', 'woman', 'nonbinary'],
  PREFERENCES: ['man', 'woman', 'everyone'],
};
