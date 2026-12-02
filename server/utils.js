const { db } = require('./db');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

function calcAge(birthdate) {
  const b = new Date(birthdate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

function isValidDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

/** Normalize YYYY-MM-DD or MM/DD/YYYY into YYYY-MM-DD (or null if invalid). */
function parseDateInput(raw) {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return isValidDate(s) ? s : null;
  }
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    let month = Number(m[1]);
    let day = Number(m[2]);
    const year = Number(m[3]);
    if (month > 12 && day <= 12) {
      [month, day] = [day, month];
    }
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const d = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) return null;
    return iso;
  }
  return null;
}

function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);
}

/** ISO date (YYYY-MM-DD) for "today minus N years". */
function dateYearsAgo(years) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

function normalizeInterest(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} &'+#.-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30);
}

async function getPhotos(userId) {
  const rows = await db.all('SELECT id, filename FROM photos WHERE user_id = ? ORDER BY position, id', userId);
  return rows.map((p) => ({
    id: p.id,
    url:
      p.filename.startsWith('/') || p.filename.startsWith('http://') || p.filename.startsWith('https://')
        ? p.filename
        : `/uploads/${p.filename}`,
  }));
}

async function getInterests(userId) {
  const rows = await db.all(
    `SELECT i.name FROM interests i
     JOIN user_interests ui ON ui.interest_id = i.id
     WHERE ui.user_id = ? ORDER BY i.name`,
    userId
  );
  return rows.map((r) => r.name);
}

/** Profile as seen by other users. */
async function publicProfile(u) {
  const [photos, interests] = await Promise.all([getPhotos(u.id), getInterests(u.id)]);
  const handle = u.username || normalizeUsername(u.email?.split('@')[0] || u.name);
  return {
    id: u.id,
    username: handle,
    name: u.name,
    age: calcAge(u.birthdate),
    gender: u.gender,
    userType: u.user_type || '',
    bio: u.bio,
    job: u.job,
    location: u.location,
    region: u.region || '',
    isVerified: Boolean(u.is_verified),
    isBoosted: Boolean(u.is_boosted),
    photos,
    interests,
  };
}

/** Profile as seen by its owner. */
async function privateProfile(u) {
  const pub = await publicProfile(u);
  return {
    ...pub,
    email: u.email,
    phone: u.phone || '',
    birthdate: u.birthdate,
    interestedIn: u.interested_in,
    ageMin: u.age_min,
    ageMax: u.age_max,
  };
}

async function getUser(id) {
  return db.get('SELECT * FROM users WHERE id = ?', id);
}

module.exports = {
  HttpError,
  calcAge,
  isValidDate,
  parseDateInput,
  dateYearsAgo,
  normalizeInterest,
  normalizeUsername,
  getPhotos,
  getInterests,
  publicProfile,
  privateProfile,
  getUser,
};

