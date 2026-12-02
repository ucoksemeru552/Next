const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { db, tx } = require('../db');
const { UPLOAD_DIR, MAX_PHOTOS, MAX_INTERESTS, GENDERS, PREFERENCES } = require('../config');
const { requireAuth } = require('../auth');
const {
  HttpError, calcAge, parseDateInput, normalizeUsername, normalizeInterest, getPhotos, getInterests, privateProfile, getUser,
} = require('../utils');

const router = express.Router();
router.use(requireAuth);

// ---------- Profile ----------

router.get('/', async (req, res) => {
  res.json({ user: await privateProfile(req.user) });
});

router.put('/', async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  const str = (v, fallback, max) => (v === undefined ? fallback : String(v).trim().slice(0, max));

  const username = b.username !== undefined ? normalizeUsername(b.username) : (u.username || normalizeUsername(u.email?.split('@')[0] || u.name));
  if (!username || username.length < 2) throw new HttpError(400, 'Username must be at least 2 characters');
  if (username !== u.username) {
    const taken = await db.get('SELECT 1 FROM users WHERE username = ? AND id <> ?', username, u.id);
    if (taken) throw new HttpError(409, 'That username is already taken');
  }

  const name = str(b.name, u.name, 40);
  const phone = str(b.phone, u.phone || '', 30);
  const userType = str(b.userType, u.user_type || '', 60);
  const bio = str(b.bio, u.bio, 500);
  const job = str(b.job, u.job, 60);
  const location = str(b.location, u.location, 60);
  const region = str(b.region, u.region || '', 80);
  const gender = b.gender ?? u.gender;
  const interestedIn = b.interestedIn ?? u.interested_in;
  const birthdate = b.birthdate !== undefined ? parseDateInput(b.birthdate) : u.birthdate;
  const ageMin = Math.max(18, Math.min(99, parseInt(b.ageMin ?? u.age_min, 10) || 18));
  const ageMax = Math.max(18, Math.min(99, parseInt(b.ageMax ?? u.age_max, 10) || 99));

  if (!name) throw new HttpError(400, 'Name is required');
  if (!GENDERS.includes(gender)) throw new HttpError(400, 'Invalid gender');
  if (!PREFERENCES.includes(interestedIn)) throw new HttpError(400, 'Invalid preference');
  if (!birthdate || calcAge(birthdate) < 18) throw new HttpError(400, 'Please enter a valid birthday (18+)');
  if (ageMin > ageMax) throw new HttpError(400, 'Minimum age cannot be greater than maximum age');

  await db.run(
    `UPDATE users SET username = ?, phone = ?, user_type = ?, name = ?, bio = ?, job = ?, location = ?, region = ?,
     gender = ?, interested_in = ?, birthdate = ?, age_min = ?, age_max = ? WHERE id = ?`,
    username, phone, userType, name, bio, job, location, region, gender, interestedIn, birthdate, ageMin, ageMax, u.id
  );

  res.json({ user: await privateProfile(await getUser(u.id)) });
});

// ---------- Interests ----------

const setInterests = tx(async (userId, names) => {
  await db.run('DELETE FROM user_interests WHERE user_id = ?', userId);
  for (const name of names) {
    await db.run('INSERT IGNORE INTO interests (name) VALUES (?)', name);
    const row = await db.get('SELECT id FROM interests WHERE name = ?', name);
    await db.run('INSERT IGNORE INTO user_interests (user_id, interest_id) VALUES (?, ?)', userId, row.id);
  }
});

router.put('/interests', async (req, res) => {
  const raw = req.body?.interests;
  if (!Array.isArray(raw)) throw new HttpError(400, 'interests must be an array');
  const names = [...new Set(raw.map(normalizeInterest).filter(Boolean))];
  if (names.length > MAX_INTERESTS) throw new HttpError(400, `You can add up to ${MAX_INTERESTS} interests`);
  await setInterests(req.user.id, names);
  res.json({ interests: await getInterests(req.user.id) });
});

// ---------- Photos ----------

const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + MIME_EXT[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS },
  fileFilter: (req, file, cb) => {
    if (MIME_EXT[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, 'Only JPG, PNG, WEBP or GIF images are allowed'));
  },
});

function removeFile(filename) {
  fs.unlink(path.join(UPLOAD_DIR, path.basename(filename)), () => {});
}

router.post('/photos', upload.array('photos', MAX_PHOTOS), async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new HttpError(400, 'No images uploaded');

  const { count, maxPos } = await db.get(
    'SELECT COUNT(*) AS count, COALESCE(MAX(position), -1) AS maxPos FROM photos WHERE user_id = ?',
    req.user.id
  );
  const room = Math.max(0, MAX_PHOTOS - Number(count));
  const accepted = files.slice(0, room);
  files.slice(room).forEach((f) => removeFile(f.filename));

  for (let i = 0; i < accepted.length; i++) {
    await db.run('INSERT INTO photos (user_id, filename, position) VALUES (?, ?, ?)', req.user.id, accepted[i].filename, Number(maxPos) + 1 + i);
  }

  res.status(201).json({
    photos: await getPhotos(req.user.id),
    skipped: files.length - accepted.length,
  });
});

router.post('/avatar', upload.single('photo'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please choose an image');
  const existing = await db.all('SELECT id, filename FROM photos WHERE user_id = ? ORDER BY position, id', req.user.id);
  if (existing.length >= MAX_PHOTOS) {
    const oldest = existing[existing.length - 1];
    await db.run('DELETE FROM photos WHERE id = ?', oldest.id);
    removeFile(oldest.filename);
  }
  await db.run('UPDATE photos SET position = position + 1 WHERE user_id = ?', req.user.id);
  await db.run('INSERT INTO photos (user_id, filename, position) VALUES (?, ?, 0)', req.user.id, req.file.filename);
  res.status(201).json({ photos: await getPhotos(req.user.id) });
});

router.delete('/photos/:id', async (req, res) => {
  const photo = await db.get('SELECT * FROM photos WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  if (!photo) throw new HttpError(404, 'Photo not found');
  await db.run('DELETE FROM photos WHERE id = ?', photo.id);
  removeFile(photo.filename);
  res.json({ photos: await getPhotos(req.user.id) });
});

const reorder = tx(async (userId, ids) => {
  for (let i = 0; i < ids.length; i++) {
    await db.run('UPDATE photos SET position = ? WHERE id = ? AND user_id = ?', i, ids[i], userId);
  }
});

router.put('/photos/order', async (req, res) => {
  const ids = (req.body?.ids || []).map(Number);
  const currentPhotos = await getPhotos(req.user.id);
  const owned = new Set(currentPhotos.map((p) => p.id));
  if (ids.length !== owned.size || !ids.every((id) => owned.has(id))) {
    throw new HttpError(400, 'Invalid photo order');
  }
  await reorder(req.user.id, ids);
  res.json({ photos: await getPhotos(req.user.id) });
});

module.exports = router;

