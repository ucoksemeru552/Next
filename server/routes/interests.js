const express = require('express');
const multer = require('multer');
const { db, tx } = require('../db');
const { requireAuth } = require('../auth');
const { HttpError, normalizeInterest, getInterests } = require('../utils');
const { MAX_INTERESTS, UPLOAD_DIR, MAX_PHOTOS } = require('../config');
const crypto = require('crypto');

const router = express.Router();
router.use(requireAuth);

const uploadText = multer({
  limits: { fileSize: 500 * 1024 },
});

const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const uploadPhoto = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + (MIME_EXT[file.mimetype] || '.jpg')),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (MIME_EXT[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, 'Only JPG, PNG, WEBP or GIF images are allowed'));
  },
});

router.get('/popular', async (req, res) => {
  const q = normalizeInterest(req.query.q || '');
  const rows = await db.all(
    `SELECT i.name, COUNT(ui.user_id) AS count
     FROM interests i
     LEFT JOIN user_interests ui ON ui.interest_id = i.id
     WHERE i.name LIKE ?
     GROUP BY i.id, i.name
     HAVING count > 0
     ORDER BY count DESC, i.name
     LIMIT 40`,
    `%${q}%`
  );
  res.json({ interests: rows });
});

const addInterestToUser = tx(async (userId, interestName) => {
  const norm = normalizeInterest(interestName);
  if (!norm) throw new HttpError(400, 'Interest name cannot be empty');

  const rowCount = await db.get('SELECT COUNT(*) as c FROM user_interests WHERE user_id = ?', userId);
  if (Number(rowCount.c) >= MAX_INTERESTS) {
    throw new HttpError(400, `You have reached the maximum of ${MAX_INTERESTS} interests`);
  }

  await db.run('INSERT IGNORE INTO interests (name) VALUES (?)', norm);
  const interestRow = await db.get('SELECT id FROM interests WHERE name = ?', norm);
  await db.run('INSERT IGNORE INTO user_interests (user_id, interest_id) VALUES (?, ?)', userId, interestRow.id);
  return norm;
});

router.post('/custom', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) throw new HttpError(400, 'Interest name is required');
  const added = await addInterestToUser(req.user.id, name);
  res.json({ added, interests: await getInterests(req.user.id) });
});

const importInterestsTx = tx(async (userId, willAdd) => {
  for (const name of willAdd) {
    await db.run('INSERT IGNORE INTO interests (name) VALUES (?)', name);
    const row = await db.get('SELECT id FROM interests WHERE name = ?', name);
    await db.run('INSERT IGNORE INTO user_interests (user_id, interest_id) VALUES (?, ?)', userId, row.id);
  }
});

router.post('/upload-file', uploadText.single('interestFile'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please select a text, CSV, or JSON file to upload');

  const content = req.file.buffer.toString('utf8');
  let extracted = [];

  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      extracted = parsed.map((item) => (typeof item === 'string' ? item : item?.name || item?.interest || ''));
    } else if (typeof parsed === 'object' && parsed !== null) {
      if (Array.isArray(parsed.interests)) {
        extracted = parsed.interests;
      } else {
        extracted = Object.values(parsed).filter((v) => typeof v === 'string');
      }
    }
  } catch {
    extracted = content.split(/[\r\n,;]+/).map((s) => s.trim());
  }

  const normalizedList = [...new Set(extracted.map(normalizeInterest).filter(Boolean))];
  if (!normalizedList.length) {
    throw new HttpError(400, 'No valid interests found in the uploaded file');
  }

  const existingInterests = new Set(await getInterests(req.user.id));
  const toAdd = normalizedList.filter((name) => !existingInterests.has(name));

  const spaceRemaining = Math.max(0, MAX_INTERESTS - existingInterests.size);
  const willAdd = toAdd.slice(0, spaceRemaining);

  await importInterestsTx(req.user.id, willAdd);

  res.json({
    message: `Successfully imported ${willAdd.length} interest${willAdd.length === 1 ? '' : 's'}`,
    added: willAdd,
    skipped: toAdd.length - willAdd.length,
    interests: await getInterests(req.user.id),
  });
});

router.post('/showcase', uploadPhoto.single('photo'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please upload a photo for this interest');
  const interestName = normalizeInterest(req.body?.interest || '');
  if (!interestName) {
    throw new HttpError(400, 'Interest name is required');
  }

  const { count, maxPos } = await db.get(
    'SELECT COUNT(*) AS count, COALESCE(MAX(position), -1) AS maxPos FROM photos WHERE user_id = ?',
    req.user.id
  );

  if (Number(count) >= MAX_PHOTOS) {
    throw new HttpError(400, `You already have the maximum of ${MAX_PHOTOS} photos. Please delete one first.`);
  }

  await db.run(
    'INSERT INTO photos (user_id, filename, position) VALUES (?, ?, ?)',
    req.user.id, req.file.filename, Number(maxPos) + 1
  );

  await addInterestToUser(req.user.id, interestName);

  const photoRows = await db.all('SELECT id, filename FROM photos WHERE user_id = ? ORDER BY position, id', req.user.id);
  res.status(201).json({
    message: `Uploaded interest showcase for #${interestName}!`,
    interests: await getInterests(req.user.id),
    photos: photoRows.map((p) => ({
      id: p.id,
      url: `/uploads/${p.filename}`,
    })),
  });
});

module.exports = router;
