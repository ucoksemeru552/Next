const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { GENDERS, PREFERENCES } = require('../config');
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../auth');
const {
  HttpError, calcAge, parseDateInput, normalizeUsername, privateProfile, getUser,
} = require('../utils');

const router = express.Router();

router.post('/register', async (req, res) => {
  const {
    username, email, password, phone = '', name, birthdate,
    gender = 'nonbinary', interestedIn = 'everyone', region = '',
  } = req.body || {};

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanUsername = normalizeUsername(username || name || cleanEmail.split('@')[0]);
  const cleanName = String(name || cleanUsername || '').trim().slice(0, 40);
  const cleanPhone = String(phone || '').trim().slice(0, 30);
  const cleanRegion = String(region || '').trim().slice(0, 80);
  const parsedBirthdate = parseDateInput(birthdate);

  if (!cleanUsername || cleanUsername.length < 2) throw new HttpError(400, 'Please enter a valid username');
  if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw new HttpError(400, 'Please enter a valid email');
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (!parsedBirthdate) throw new HttpError(400, 'Please enter a valid birthday (MM/DD/YYYY or YYYY-MM-DD)');
  if (calcAge(parsedBirthdate) < 18) throw new HttpError(400, 'You must be at least 18 years old');
  if (!GENDERS.includes(gender)) throw new HttpError(400, 'Please select a gender');
  if (!PREFERENCES.includes(interestedIn)) throw new HttpError(400, 'Invalid preference');

  if (await db.get('SELECT 1 FROM users WHERE email = ?', cleanEmail)) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  if (await db.get('SELECT 1 FROM users WHERE username = ?', cleanUsername)) {
    throw new HttpError(409, 'That username is already taken');
  }

  const hash = await bcrypt.hash(password, 10);
  const result = await db.run(
    `INSERT INTO users (username, email, password_hash, phone, name, birthdate, gender, interested_in, bio, region)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    cleanUsername, cleanEmail, hash, cleanPhone, cleanName, parsedBirthdate, gender, interestedIn, '', cleanRegion
  );

  const user = await getUser(Number(result.lastInsertRowid));
  setAuthCookie(res, user.id);
  res.status(201).json({ user: await privateProfile(user) });
});

router.post('/login', async (req, res) => {
  const { email, username, password, phone } = req.body || {};
  const rawIdent = String(username || email || '').trim().toLowerCase();
  const cleanHandle = normalizeUsername(rawIdent);
  const user = await db.get(
    'SELECT * FROM users WHERE email = ? OR username = ?',
    rawIdent, cleanHandle
  );
  const ok = user && (await bcrypt.compare(String(password || ''), user.password_hash));
  if (!ok) throw new HttpError(401, 'Invalid username/email or password');
  if (user.is_banned) {
    throw new HttpError(403, user.ban_reason ? `Account suspended: ${user.ban_reason}` : 'Your account has been suspended');
  }

  const cleanPhone = String(phone || '').trim().slice(0, 30);
  if (cleanPhone && !user.phone) {
    await db.run('UPDATE users SET phone = ? WHERE id = ?', cleanPhone, user.id);
    user.phone = cleanPhone;
  }

  setAuthCookie(res, user.id);
  res.json({ user: await privateProfile(user) });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await privateProfile(req.user) });
});

module.exports = router;

