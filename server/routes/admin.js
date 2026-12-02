const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { db, tx } = require('../db');
const { JWT_SECRET, UPLOAD_DIR, GENDERS, PREFERENCES } = require('../config');
const {
  HttpError, calcAge, parseDateInput, normalizeUsername, normalizeInterest,
  getPhotos, getInterests, publicProfile, getUser,
} = require('../utils');

const router = express.Router();

const ADMIN_COOKIE = 'admin_token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function signAdminToken(admin) {
  return jwt.sign({ sub: String(admin.id), scope: 'admin', role: admin.role }, JWT_SECRET, { expiresIn: '7d' });
}

function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.scope !== 'admin') return null;
    return Number(payload.sub) || null;
  } catch {
    return null;
  }
}

function setAdminCookie(req, res, admin) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(ADMIN_COOKIE, signAdminToken(admin), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: MAX_AGE_MS,
  });
}

function clearAdminCookie(req, res) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(ADMIN_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
  });
}

function sanitizeAdmin(a) {
  return {
    id: a.id,
    username: a.username,
    role: a.role,
    lastLoginAt: a.last_login_at,
    createdAt: a.created_at,
  };
}

async function requireAdmin(req, res, next) {
  const adminId = verifyAdminToken(req.cookies?.[ADMIN_COOKIE]);
  const admin = adminId && (await db.get('SELECT * FROM admins WHERE id = ?', adminId));
  if (!admin) {
    clearAdminCookie(req, res);
    return res.status(401).json({ error: 'Admin authentication required' });
  }
  req.admin = admin;
  next();
}

function requireSuperadmin(req, res, next) {
  if (req.admin.role !== 'superadmin') {
    return res.status(403).json({ error: 'Superadmin privileges required' });
  }
  next();
}

async function logAction(admin, action, targetType = '', targetId = null, details = '') {
  try {
    await db.run(
      'INSERT INTO admin_logs (admin_id, admin_name, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)',
      admin?.id || null,
      admin?.username || 'system',
      String(action).slice(0, 80),
      String(targetType || '').slice(0, 40),
      targetId != null ? Number(targetId) : null,
      String(details || '').slice(0, 500)
    );
  } catch (err) {
    console.error('Admin audit log error:', err);
  }
}

function kickUserSockets(req, userId, reason = 'banned') {
  const userSockets = req.app.get('userSockets');
  if (!userSockets) return;
  const set = userSockets.get(Number(userId));
  if (!set) return;
  for (const ws of set) {
    try {
      ws.close(4003, reason);
    } catch {
      // ignore
    }
  }
}

function removeLocalPhotoFile(filename) {
  if (!filename || filename.startsWith('/') || filename.startsWith('http://') || filename.startsWith('https://')) {
    return;
  }
  fs.unlink(path.join(UPLOAD_DIR, path.basename(filename)), () => {});
}

function toPhotoUrl(filename) {
  if (!filename) return '';
  if (filename.startsWith('/') || filename.startsWith('http://') || filename.startsWith('https://')) {
    return filename;
  }
  return `/uploads/${filename}`;
}

function isUserOnline(req, userId) {
  const userSockets = req.app.get('userSockets');
  if (!userSockets) return false;
  const set = userSockets.get(Number(userId));
  return Boolean(set && set.size > 0);
}

// ============================================================================
// AUTH ENDPOINTS
// ============================================================================

router.post('/auth/login', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!username || !password) throw new HttpError(400, 'Username and password are required');

  const admin = await db.get('SELECT * FROM admins WHERE LOWER(username) = ?', username);
  const ok = admin && (await bcrypt.compare(password, admin.password_hash));
  if (!ok) throw new HttpError(401, 'Invalid admin credentials');

  await db.run('UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', admin.id);
  const updated = await db.get('SELECT * FROM admins WHERE id = ?', admin.id);
  setAdminCookie(req, res, updated);
  await logAction(updated, 'admin.login', 'admin', updated.id, 'Signed in to Admin Dashboard');
  res.json({ admin: sanitizeAdmin(updated) });
});

router.post('/auth/logout', (req, res) => {
  clearAdminCookie(req, res);
  res.json({ ok: true });
});

router.get('/auth/me', requireAdmin, (req, res) => {
  res.json({ admin: sanitizeAdmin(req.admin) });
});

// Protect all routes below
router.use(requireAdmin);

// ============================================================================
// OVERVIEW & ANALYTICS
// ============================================================================

router.get('/overview', async (req, res) => {
  const userSockets = req.app.get('userSockets');
  const onlineUsers = userSockets ? userSockets.size : 0;

  const [
    userStats,
    photoStats,
    swipeStats,
    matchStats,
    msgStats,
    reportStats,
    interestStats,
    signupSeries,
    swipeSeries,
    matchSeries,
    msgSeries,
    genderRows,
    prefRows,
    typeRows,
    ageRows,
    locationRows,
    topInterests,
    topProfiles,
  ] = await Promise.all([
    db.get(`
      SELECT
        COUNT(*) AS totalUsers,
        SUM(DATE(created_at) = CURDATE()) AS newUsersToday,
        SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS newUsers7d,
        SUM(is_verified = 1) AS verifiedUsers,
        SUM(is_boosted = 1) AS boostedUsers,
        SUM(is_banned = 1) AS bannedUsers
      FROM users
    `),
    db.get('SELECT COUNT(*) AS totalPhotos FROM photos'),
    db.get(`
      SELECT
        COUNT(*) AS totalSwipes,
        SUM(liked = 1) AS totalLikes,
        SUM(liked = 0) AS totalPasses
      FROM swipes
    `),
    db.get('SELECT COUNT(*) AS totalMatches FROM matches'),
    db.get(`
      SELECT
        COUNT(*) AS totalMessages,
        SUM(is_read = 0) AS unreadMessages
      FROM messages
    `),
    db.get("SELECT SUM(status = 'pending') AS pendingReports, COUNT(*) AS totalReports FROM reports"),
    db.get('SELECT COUNT(*) AS totalInterests FROM interests'),
    db.all(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS c
      FROM users
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY d
    `),
    db.all(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d,
             SUM(liked = 1) AS likes,
             SUM(liked = 0) AS passes
      FROM swipes
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY d
    `),
    db.all(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS c
      FROM matches
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY d
    `),
    db.all(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS c
      FROM messages
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY d
    `),
    db.all('SELECT gender AS label, COUNT(*) AS count FROM users GROUP BY gender ORDER BY count DESC'),
    db.all('SELECT interested_in AS label, COUNT(*) AS count FROM users GROUP BY interested_in ORDER BY count DESC'),
    db.all(`
      SELECT CASE WHEN user_type = '' THEN 'Unspecified' ELSE user_type END AS label, COUNT(*) AS count
      FROM users GROUP BY label ORDER BY count DESC
    `),
    db.all(`
      SELECT
        CASE
          WHEN TIMESTAMPDIFF(YEAR, STR_TO_DATE(birthdate, '%Y-%m-%d'), CURDATE()) <= 20 THEN '18-20'
          WHEN TIMESTAMPDIFF(YEAR, STR_TO_DATE(birthdate, '%Y-%m-%d'), CURDATE()) BETWEEN 21 AND 23 THEN '21-23'
          WHEN TIMESTAMPDIFF(YEAR, STR_TO_DATE(birthdate, '%Y-%m-%d'), CURDATE()) BETWEEN 24 AND 26 THEN '24-26'
          ELSE '27+'
        END AS label,
        COUNT(*) AS count
      FROM users
      GROUP BY label
      ORDER BY FIELD(label, '18-20', '21-23', '24-26', '27+')
    `),
    // Daerah (region) dipakai dulu; kalau kosong pakai location lama
    db.all(`
      SELECT CASE
               WHEN region <> '' THEN region
               WHEN location <> '' THEN location
               ELSE 'Unspecified'
             END AS label,
             COUNT(*) AS count
      FROM users GROUP BY label ORDER BY count DESC LIMIT 8
    `),
    db.all(`
      SELECT i.id, i.name, COUNT(ui.user_id) AS count
      FROM interests i
      LEFT JOIN user_interests ui ON ui.interest_id = i.id
      GROUP BY i.id, i.name
      ORDER BY count DESC, i.name ASC
      LIMIT 12
    `),
    db.all(`
      SELECT
        u.id, u.username, u.name, u.gender, u.user_type, u.birthdate, u.is_verified, u.is_boosted, u.is_banned,
        (SELECT filename FROM photos p WHERE p.user_id = u.id ORDER BY p.position, p.id LIMIT 1) AS avatar,
        (SELECT COUNT(*) FROM swipes s WHERE s.swipee_id = u.id AND s.liked = 1) AS likes_received,
        (SELECT COUNT(*) FROM matches m WHERE m.user1_id = u.id OR m.user2_id = u.id) AS matches_count
      FROM users u
      ORDER BY likes_received DESC, matches_count DESC, u.id DESC
      LIMIT 8
    `),
  ]);

  const totalSwipes = Number(swipeStats?.totalSwipes || 0);
  const totalLikes = Number(swipeStats?.totalLikes || 0);
  const totalPasses = Number(swipeStats?.totalPasses || 0);
  const totalMatches = Number(matchStats?.totalMatches || 0);

  const likeRate = totalSwipes > 0 ? Math.round((totalLikes / totalSwipes) * 1000) / 10 : 0;
  const matchConversionRate = totalLikes > 0 ? Math.min(100, Math.round(((totalMatches * 2) / totalLikes) * 1000) / 10) : 0;

  // Build continuous 7-day series
  const toMap = (rows, key = 'c') => {
    const m = new Map();
    for (const r of rows) m.set(r.d, Number(r[key] || 0));
    return m;
  };
  const signupMap = toMap(signupSeries);
  const likesMap = toMap(swipeSeries, 'likes');
  const passesMap = toMap(swipeSeries, 'passes');
  const matchMap = toMap(matchSeries);
  const msgMap = toMap(msgSeries);

  const dailyActivity = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    dailyActivity.push({
      date: iso,
      signups: signupMap.get(iso) || 0,
      likes: likesMap.get(iso) || 0,
      passes: passesMap.get(iso) || 0,
      matches: matchMap.get(iso) || 0,
      messages: msgMap.get(iso) || 0,
    });
  }

  res.json({
    kpis: {
      totalUsers: Number(userStats?.totalUsers || 0),
      newUsersToday: Number(userStats?.newUsersToday || 0),
      newUsers7d: Number(userStats?.newUsers7d || 0),
      onlineUsers,
      verifiedUsers: Number(userStats?.verifiedUsers || 0),
      boostedUsers: Number(userStats?.boostedUsers || 0),
      bannedUsers: Number(userStats?.bannedUsers || 0),
      totalPhotos: Number(photoStats?.totalPhotos || 0),
      totalSwipes,
      totalLikes,
      totalPasses,
      likeRate,
      totalMatches,
      matchConversionRate,
      totalMessages: Number(msgStats?.totalMessages || 0),
      unreadMessages: Number(msgStats?.unreadMessages || 0),
      pendingReports: Number(reportStats?.pendingReports || 0),
      totalReports: Number(reportStats?.totalReports || 0),
      totalInterests: Number(interestStats?.totalInterests || 0),
    },
    dailyActivity,
    demographics: {
      gender: genderRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      interestedIn: prefRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      userType: typeRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      ageGroups: ageRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      locations: locationRows.map((r) => ({ label: r.label, count: Number(r.count) })),
    },
    topInterests: topInterests.map((r) => ({ id: r.id, name: r.name, count: Number(r.count) })),
    topProfiles: topProfiles.map((u) => ({
      id: u.id,
      username: u.username || `user${u.id}`,
      name: u.name,
      age: calcAge(u.birthdate),
      gender: u.gender,
      userType: u.user_type || '',
      avatar: toPhotoUrl(u.avatar),
      likesReceived: Number(u.likes_received || 0),
      matchesCount: Number(u.matches_count || 0),
      isVerified: Boolean(u.is_verified),
      isBoosted: Boolean(u.is_boosted),
      isBanned: Boolean(u.is_banned),
    })),
  });
});

// ============================================================================
// USER & PROFILE MANAGEMENT
// ============================================================================

router.get('/users', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const status = String(req.query.status || 'all').trim();
  const gender = String(req.query.gender || 'all').trim();
  const type = String(req.query.type || 'all').trim();
  const sort = String(req.query.sort || 'newest').trim();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const offset = (page - 1) * limit;

  const where = ['1=1'];
  const params = [];

  if (q) {
    const like = `%${q}%`;
    where.push('(u.username LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.location LIKE ? OR u.region LIKE ? OR u.job LIKE ? OR u.user_type LIKE ?)');
    params.push(like, like, like, like, like, like, like, like);
  }
  if (gender !== 'all' && GENDERS.includes(gender)) {
    where.push('u.gender = ?');
    params.push(gender);
  }
  if (type !== 'all' && type !== '') {
    where.push('LOWER(u.user_type) = LOWER(?)');
    params.push(type);
  }

  if (status === 'verified') where.push('u.is_verified = 1');
  else if (status === 'boosted') where.push('u.is_boosted = 1');
  else if (status === 'banned') where.push('u.is_banned = 1');
  else if (status === 'nophotos') where.push('NOT EXISTS (SELECT 1 FROM photos p WHERE p.user_id = u.id)');
  else if (status === 'online') {
    const userSockets = req.app.get('userSockets');
    const onlineIds = userSockets ? [...userSockets.keys()] : [];
    if (onlineIds.length === 0) {
      return res.json({ users: [], total: 0, page, limit, totalPages: 1 });
    }
    where.push(`u.id IN (${onlineIds.map(() => '?').join(',')})`);
    params.push(...onlineIds);
  }

  let orderSql = 'u.created_at DESC, u.id DESC';
  if (sort === 'likes') orderSql = 'likes_received DESC, u.id DESC';
  else if (sort === 'matches') orderSql = 'matches_count DESC, u.id DESC';
  else if (sort === 'name') orderSql = 'u.name ASC, u.id ASC';

  const whereSql = where.join(' AND ');
  const totalRow = await db.get(`SELECT COUNT(*) AS c FROM users u WHERE ${whereSql}`, params);
  const total = Number(totalRow?.c || 0);

  const rows = await db.all(
    `SELECT u.*,
       (SELECT filename FROM photos p WHERE p.user_id = u.id ORDER BY p.position, p.id LIMIT 1) AS avatar,
       (SELECT COUNT(*) FROM photos p WHERE p.user_id = u.id) AS photo_count,
       (SELECT COUNT(*) FROM swipes s WHERE s.swipee_id = u.id AND s.liked = 1) AS likes_received,
       (SELECT COUNT(*) FROM matches m WHERE m.user1_id = u.id OR m.user2_id = u.id) AS matches_count,
       (SELECT COUNT(*) FROM reports r WHERE r.reported_id = u.id AND r.status = 'pending') AS pending_reports
     FROM users u
     WHERE ${whereSql}
     ORDER BY ${orderSql}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const users = await Promise.all(
    rows.map(async (u) => ({
      id: u.id,
      username: u.username || `user${u.id}`,
      email: u.email,
      phone: u.phone || '',
      name: u.name,
      age: calcAge(u.birthdate),
      birthdate: u.birthdate,
      gender: u.gender,
      interestedIn: u.interested_in,
      userType: u.user_type || '',
      job: u.job || '',
      location: u.location || '',
      region: u.region || '',
      bio: u.bio || '',
      avatar: toPhotoUrl(u.avatar),
      photoCount: Number(u.photo_count || 0),
      likesReceived: Number(u.likes_received || 0),
      matchesCount: Number(u.matches_count || 0),
      pendingReports: Number(u.pending_reports || 0),
      interests: await getInterests(u.id),
      isVerified: Boolean(u.is_verified),
      isBoosted: Boolean(u.is_boosted),
      isBanned: Boolean(u.is_banned),
      banReason: u.ban_reason || '',
      isOnline: isUserOnline(req, u.id),
      createdAt: u.created_at,
    }))
  );

  res.json({
    users,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.post('/users', async (req, res) => {
  const b = req.body || {};
  const cleanEmail = String(b.email || '').trim().toLowerCase();
  const cleanUsername = normalizeUsername(b.username || b.name || cleanEmail.split('@')[0]);
  const cleanName = String(b.name || cleanUsername || '').trim().slice(0, 40);
  const password = String(b.password || '');
  const phone = String(b.phone || '').trim().slice(0, 30);
  const parsedBirthdate = parseDateInput(b.birthdate);
  const gender = b.gender || 'nonbinary';
  const interestedIn = b.interestedIn || 'everyone';
  const userType = String(b.userType || '').trim().slice(0, 60);
  const job = String(b.job || '').trim().slice(0, 60);
  const location = String(b.location || '').trim().slice(0, 60);
  const region = String(b.region || '').trim().slice(0, 80);
  const bio = String(b.bio || '').trim().slice(0, 500);
  const isVerified = b.isVerified ? 1 : 0;
  const isBoosted = b.isBoosted ? 1 : 0;

  if (!cleanUsername || cleanUsername.length < 2) throw new HttpError(400, 'Username must be at least 2 characters');
  if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw new HttpError(400, 'Please enter a valid email');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (!parsedBirthdate || calcAge(parsedBirthdate) < 18) throw new HttpError(400, 'User must be at least 18 years old');
  if (!GENDERS.includes(gender)) throw new HttpError(400, 'Invalid gender');
  if (!PREFERENCES.includes(interestedIn)) throw new HttpError(400, 'Invalid preference');

  if (await db.get('SELECT 1 FROM users WHERE email = ?', cleanEmail)) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  if (await db.get('SELECT 1 FROM users WHERE username = ?', cleanUsername)) {
    throw new HttpError(409, 'That username is already taken');
  }

  const hash = await bcrypt.hash(password, 10);
  const r = await db.run(
    `INSERT INTO users (username, email, password_hash, phone, name, birthdate, gender, interested_in, user_type, bio, job, location, region, is_verified, is_boosted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    cleanUsername, cleanEmail, hash, phone, cleanName, parsedBirthdate, gender, interestedIn, userType, bio, job, location, region, isVerified, isBoosted
  );
  const createdId = Number(r.lastInsertRowid);
  await logAction(req.admin, 'user.create', 'user', createdId, `Created @${cleanUsername} (${cleanEmail})`);
  const created = await getUser(createdId);
  res.status(201).json({ user: await publicProfile(created) });
});

router.get('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');

  const [photos, interests, swipeStats, matchRows, msgStats, reportRows] = await Promise.all([
    getPhotos(u.id),
    getInterests(u.id),
    db.get(`
      SELECT
        (SELECT COUNT(*) FROM swipes WHERE swiper_id = ? AND liked = 1) AS likesSent,
        (SELECT COUNT(*) FROM swipes WHERE swiper_id = ? AND liked = 0) AS passesSent,
        (SELECT COUNT(*) FROM swipes WHERE swipee_id = ? AND liked = 1) AS likesReceived,
        (SELECT COUNT(*) FROM swipes WHERE swipee_id = ? AND liked = 0) AS passesReceived
    `, u.id, u.id, u.id, u.id),
    db.all(`
      SELECT m.id, m.created_at,
        CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END AS other_id,
        ou.username AS other_username, ou.name AS other_name,
        (SELECT filename FROM photos p WHERE p.user_id = ou.id ORDER BY p.position, p.id LIMIT 1) AS other_avatar,
        (SELECT COUNT(*) FROM messages ms WHERE ms.match_id = m.id) AS msg_count
      FROM matches m
      JOIN users ou ON ou.id = CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END
      WHERE m.user1_id = ? OR m.user2_id = ?
      ORDER BY m.created_at DESC
      LIMIT 20
    `, u.id, u.id, u.id, u.id),
    db.get('SELECT COUNT(*) AS messagesSent FROM messages WHERE sender_id = ?', u.id),
    db.all(`
      SELECT r.*, rep.username AS reporter_username, rep.name AS reporter_name
      FROM reports r
      LEFT JOIN users rep ON rep.id = r.reporter_id
      WHERE r.reported_id = ?
      ORDER BY r.created_at DESC
    `, u.id),
  ]);

  res.json({
    user: {
      id: u.id,
      username: u.username || `user${u.id}`,
      email: u.email,
      phone: u.phone || '',
      name: u.name,
      birthdate: u.birthdate,
      age: calcAge(u.birthdate),
      gender: u.gender,
      interestedIn: u.interested_in,
      userType: u.user_type || '',
      bio: u.bio || '',
      job: u.job || '',
      location: u.location || '',
      region: u.region || '',
      ageMin: u.age_min,
      ageMax: u.age_max,
      isVerified: Boolean(u.is_verified),
      isBoosted: Boolean(u.is_boosted),
      isBanned: Boolean(u.is_banned),
      banReason: u.ban_reason || '',
      isOnline: isUserOnline(req, u.id),
      createdAt: u.created_at,
      photos,
      interests,
    },
    stats: {
      likesSent: Number(swipeStats?.likesSent || 0),
      passesSent: Number(swipeStats?.passesSent || 0),
      likesReceived: Number(swipeStats?.likesReceived || 0),
      passesReceived: Number(swipeStats?.passesReceived || 0),
      matchesCount: matchRows.length,
      messagesSent: Number(msgStats?.messagesSent || 0),
    },
    matches: matchRows.map((m) => ({
      id: m.id,
      createdAt: m.created_at,
      messageCount: Number(m.msg_count || 0),
      otherUser: {
        id: m.other_id,
        username: m.other_username || `user${m.other_id}`,
        name: m.other_name,
        avatar: toPhotoUrl(m.other_avatar),
      },
    })),
    reports: reportRows.map((r) => ({
      id: r.id,
      targetType: r.target_type || 'account',
      messageId: r.message_id || null,
      matchId: r.match_id || null,
      messageExcerpt: r.message_excerpt || '',
      reason: r.reason,
      details: r.details,
      status: r.status,
      adminNote: r.admin_note || '',
      createdAt: r.created_at,
      reporterUsername: r.reporter_username || null,
    })),
  });
});

router.put('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');

  const b = req.body || {};
  const str = (v, fallback, max) => (v === undefined ? fallback : String(v).trim().slice(0, max));

  const username = b.username !== undefined ? normalizeUsername(b.username) : (u.username || `user${u.id}`);
  if (!username || username.length < 2) throw new HttpError(400, 'Username must be at least 2 characters');
  if (username !== u.username) {
    const taken = await db.get('SELECT 1 FROM users WHERE username = ? AND id <> ?', username, id);
    if (taken) throw new HttpError(409, 'That username is already taken');
  }

  const email = b.email !== undefined ? String(b.email).trim().toLowerCase() : u.email;
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Please enter a valid email');
  if (email !== u.email) {
    const taken = await db.get('SELECT 1 FROM users WHERE email = ? AND id <> ?', email, id);
    if (taken) throw new HttpError(409, 'That email is already taken');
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
  const isVerified = b.isVerified !== undefined ? (b.isVerified ? 1 : 0) : u.is_verified;
  const isBoosted = b.isBoosted !== undefined ? (b.isBoosted ? 1 : 0) : u.is_boosted;

  if (!name) throw new HttpError(400, 'Name is required');
  if (!GENDERS.includes(gender)) throw new HttpError(400, 'Invalid gender');
  if (!PREFERENCES.includes(interestedIn)) throw new HttpError(400, 'Invalid preference');
  if (!birthdate || calcAge(birthdate) < 18) throw new HttpError(400, 'Please enter a valid birthday (18+)');
  if (ageMin > ageMax) throw new HttpError(400, 'Minimum age cannot be greater than maximum age');

  let passwordHash = u.password_hash;
  if (b.newPassword && String(b.newPassword).trim()) {
    const pwd = String(b.newPassword).trim();
    if (pwd.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');
    passwordHash = await bcrypt.hash(pwd, 10);
  }

  await db.run(
    `UPDATE users SET username = ?, email = ?, password_hash = ?, phone = ?, user_type = ?, name = ?, bio = ?, job = ?, location = ?, region = ?,
     gender = ?, interested_in = ?, birthdate = ?, age_min = ?, age_max = ?, is_verified = ?, is_boosted = ? WHERE id = ?`,
    username, email, passwordHash, phone, userType, name, bio, job, location, region, gender, interestedIn, birthdate, ageMin, ageMax, isVerified, isBoosted, id
  );

  await logAction(req.admin, 'user.update', 'user', id, `Updated profile @${username}`);
  const updated = await getUser(id);
  res.json({ user: await publicProfile(updated) });
});

router.post('/users/:id/verify', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');
  const nextVal = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : (u.is_verified ? 0 : 1);
  await db.run('UPDATE users SET is_verified = ? WHERE id = ?', nextVal, id);
  await logAction(req.admin, 'user.verify', 'user', id, `${nextVal ? 'Verified' : 'Unverified'} @${u.username || u.id}`);
  res.json({ isVerified: Boolean(nextVal) });
});

router.post('/users/:id/boost', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');
  const nextVal = req.body?.boosted !== undefined ? (req.body.boosted ? 1 : 0) : (u.is_boosted ? 0 : 1);
  await db.run('UPDATE users SET is_boosted = ? WHERE id = ?', nextVal, id);
  await logAction(req.admin, 'user.boost', 'user', id, `${nextVal ? 'Boosted' : 'Unboosted'} @${u.username || u.id}`);
  res.json({ isBoosted: Boolean(nextVal) });
});

router.post('/users/:id/ban', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');
  const banned = req.body?.banned !== undefined ? Boolean(req.body.banned) : !Boolean(u.is_banned);
  const reason = banned ? String(req.body?.reason || 'Violation of Next community guidelines').trim().slice(0, 255) : '';
  await db.run('UPDATE users SET is_banned = ?, ban_reason = ? WHERE id = ?', banned ? 1 : 0, reason, id);
  if (banned) {
    kickUserSockets(req, id, 'banned');
  }
  await logAction(
    req.admin,
    banned ? 'user.ban' : 'user.unban',
    'user',
    id,
    banned ? `Banned @${u.username || u.id}: ${reason}` : `Unbanned @${u.username || u.id}`
  );
  res.json({ isBanned: banned, banReason: reason });
});

router.post('/users/:id/reset-swipes', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');
  const r = await db.run('DELETE FROM swipes WHERE swiper_id = ?', id);
  await logAction(req.admin, 'user.reset_swipes', 'user', id, `Reset ${r.changes} swipes for @${u.username || u.id}`);
  res.json({ cleared: Number(r.changes || 0) });
});

router.delete('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  const u = await getUser(id);
  if (!u) throw new HttpError(404, 'User not found');
  const photoRows = await db.all('SELECT filename FROM photos WHERE user_id = ?', id);
  kickUserSockets(req, id, 'deleted');
  await db.run('DELETE FROM users WHERE id = ?', id);
  for (const p of photoRows) removeLocalPhotoFile(p.filename);
  await logAction(req.admin, 'user.delete', 'user', id, `Deleted account @${u.username || u.id} (${u.email})`);
  res.json({ ok: true });
});

// ============================================================================
// PHOTO MODERATION
// ============================================================================

router.get('/photos', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 40));
  const offset = (page - 1) * limit;

  const where = ['1=1'];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    where.push('(u.username LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = where.join(' AND ');
  const totalRow = await db.get(
    `SELECT COUNT(*) AS c FROM photos p JOIN users u ON u.id = p.user_id WHERE ${whereSql}`,
    params
  );
  const total = Number(totalRow?.c || 0);

  const rows = await db.all(
    `SELECT p.id, p.user_id, p.filename, p.position,
            u.username, u.name, u.is_verified, u.is_banned
     FROM photos p
     JOIN users u ON u.id = p.user_id
     WHERE ${whereSql}
     ORDER BY p.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  res.json({
    photos: rows.map((p) => ({
      id: p.id,
      userId: p.user_id,
      url: toPhotoUrl(p.filename),
      position: p.position,
      username: p.username || `user${p.user_id}`,
      name: p.name,
      isVerified: Boolean(p.is_verified),
      isBanned: Boolean(p.is_banned),
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.delete('/photos/:id', async (req, res) => {
  const id = Number(req.params.id);
  const photo = await db.get(
    `SELECT p.*, u.username FROM photos p JOIN users u ON u.id = p.user_id WHERE p.id = ?`,
    id
  );
  if (!photo) throw new HttpError(404, 'Photo not found');
  await db.run('DELETE FROM photos WHERE id = ?', id);
  removeLocalPhotoFile(photo.filename);
  await logAction(req.admin, 'photo.delete', 'photo', id, `Removed photo #${id} belonging to @${photo.username || photo.user_id}`);
  res.json({ ok: true });
});

// ============================================================================
// CUPID MATCHMAKER, MATCHES & SWIPES
// ============================================================================

router.get('/matches', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

  const where = ['1=1'];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    where.push('(u1.username LIKE ? OR u1.name LIKE ? OR u2.username LIKE ? OR u2.name LIKE ?)');
    params.push(like, like, like, like);
  }

  const rows = await db.all(
    `SELECT m.id, m.created_at,
            u1.id AS u1_id, u1.username AS u1_username, u1.name AS u1_name, u1.is_verified AS u1_verified,
            (SELECT filename FROM photos p WHERE p.user_id = u1.id ORDER BY p.position, p.id LIMIT 1) AS u1_avatar,
            u2.id AS u2_id, u2.username AS u2_username, u2.name AS u2_name, u2.is_verified AS u2_verified,
            (SELECT filename FROM photos p WHERE p.user_id = u2.id ORDER BY p.position, p.id LIMIT 1) AS u2_avatar,
            (SELECT COUNT(*) FROM messages ms WHERE ms.match_id = m.id) AS msg_count,
            (SELECT COUNT(*) FROM messages ms WHERE ms.match_id = m.id AND ms.is_read = 0) AS unread_count,
            lm.body AS last_body, lm.created_at AS last_at
     FROM matches m
     JOIN users u1 ON u1.id = m.user1_id
     JOIN users u2 ON u2.id = m.user2_id
     LEFT JOIN messages lm ON lm.id = (SELECT MAX(id) FROM messages WHERE match_id = m.id)
     WHERE ${where.join(' AND ')}
     ORDER BY COALESCE(lm.created_at, m.created_at) DESC
     LIMIT ?`,
    [...params, limit]
  );

  res.json({
    matches: rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      messageCount: Number(r.msg_count || 0),
      unreadCount: Number(r.unread_count || 0),
      lastMessage: r.last_body == null ? null : { body: r.last_body, createdAt: r.last_at },
      user1: {
        id: r.u1_id,
        username: r.u1_username || `user${r.u1_id}`,
        name: r.u1_name,
        isVerified: Boolean(r.u1_verified),
        avatar: toPhotoUrl(r.u1_avatar),
      },
      user2: {
        id: r.u2_id,
        username: r.u2_username || `user${r.u2_id}`,
        name: r.u2_name,
        isVerified: Boolean(r.u2_verified),
        avatar: toPhotoUrl(r.u2_avatar),
      },
    })),
  });
});

const createCupidMatchTx = tx(async (u1, u2, icebreaker) => {
  await db.run(
    `INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE liked = 1, created_at = UTC_TIMESTAMP()`,
    u1.id, u2.id
  );
  await db.run(
    `INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE liked = 1, created_at = UTC_TIMESTAMP()`,
    u2.id, u1.id
  );

  const [a, b] = u1.id < u2.id ? [u1.id, u2.id] : [u2.id, u1.id];
  const created = await db.run('INSERT IGNORE INTO matches (user1_id, user2_id) VALUES (?, ?)', a, b);
  const matchRow = await db.get('SELECT * FROM matches WHERE user1_id = ? AND user2_id = ?', a, b);

  let msgRow = null;
  if (icebreaker) {
    const mr = await db.run(
      'INSERT INTO messages (match_id, sender_id, body) VALUES (?, ?, ?)',
      matchRow.id, u1.id, icebreaker
    );
    msgRow = await db.get('SELECT * FROM messages WHERE id = ?', Number(mr.lastInsertRowid));
  }
  return { matchRow, isNew: created.changes > 0, msgRow };
});

router.post('/matches', async (req, res) => {
  const user1Id = Number(req.body?.user1Id);
  const user2Id = Number(req.body?.user2Id);
  const icebreaker = String(req.body?.icebreaker || '').trim().slice(0, 1000);

  if (!Number.isInteger(user1Id) || !Number.isInteger(user2Id) || user1Id === user2Id) {
    throw new HttpError(400, 'Please select two distinct users');
  }

  const [u1, u2] = await Promise.all([getUser(user1Id), getUser(user2Id)]);
  if (!u1 || !u2) throw new HttpError(404, 'One or both users not found');
  if (u1.is_banned || u2.is_banned) throw new HttpError(400, 'Cannot match a banned account');

  const { matchRow, isNew, msgRow } = await createCupidMatchTx(u1, u2, icebreaker);
  const io = req.app.get('io');
  if (io && isNew) {
    io.to(`user:${u1.id}`).emit('match', { id: matchRow.id, user: await publicProfile(u2) });
    io.to(`user:${u2.id}`).emit('match', { id: matchRow.id, user: await publicProfile(u1) });
  }
  if (io && msgRow) {
    io.to(`user:${u1.id}`).to(`user:${u2.id}`).emit('message', {
      message: {
        id: msgRow.id,
        matchId: msgRow.match_id,
        senderId: msgRow.sender_id,
        body: msgRow.body,
        isRead: Boolean(msgRow.is_read),
        createdAt: msgRow.created_at,
      },
      from: { id: u1.id, name: u1.name },
    });
  }

  await logAction(
    req.admin,
    'match.create',
    'match',
    matchRow.id,
    `Cupid matched @${u1.username || u1.id} & @${u2.username || u2.id}${icebreaker ? ' with icebreaker' : ''}`
  );
  res.status(isNew ? 201 : 200).json({ id: matchRow.id, created: isNew });
});

router.get('/matches/:id/messages', async (req, res) => {
  const matchId = Number(req.params.id);
  const m = await db.get('SELECT * FROM matches WHERE id = ?', matchId);
  if (!m) throw new HttpError(404, 'Match not found');

  const [u1, u2, msgs] = await Promise.all([
    getUser(m.user1_id),
    getUser(m.user2_id),
    db.all(
      `SELECT ms.*, u.username AS sender_username, u.name AS sender_name
       FROM messages ms
       JOIN users u ON u.id = ms.sender_id
       WHERE ms.match_id = ?
       ORDER BY ms.id ASC
       LIMIT 300`,
      matchId
    ),
  ]);

  res.json({
    match: {
      id: m.id,
      createdAt: m.created_at,
      user1: u1 ? await publicProfile(u1) : null,
      user2: u2 ? await publicProfile(u2) : null,
    },
    messages: msgs.map((r) => ({
      id: r.id,
      matchId: r.match_id,
      senderId: r.sender_id,
      senderUsername: r.sender_username || `user${r.sender_id}`,
      senderName: r.sender_name,
      body: r.body,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    })),
  });
});

router.delete('/matches/:id', async (req, res) => {
  const matchId = Number(req.params.id);
  const m = await db.get('SELECT * FROM matches WHERE id = ?', matchId);
  if (!m) throw new HttpError(404, 'Match not found');

  await db.run('DELETE FROM matches WHERE id = ?', matchId);
  const io = req.app.get('io');
  if (io) {
    io.to(`user:${m.user1_id}`).to(`user:${m.user2_id}`).emit('unmatch', { matchId });
  }
  await logAction(req.admin, 'match.delete', 'match', matchId, `Unmatched pair (${m.user1_id}, ${m.user2_id})`);
  res.json({ ok: true });
});

router.get('/swipes', async (req, res) => {
  const filter = String(req.query.filter || 'all').trim();
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 60));

  const where = ['1=1'];
  if (filter === 'likes') where.push('s.liked = 1');
  else if (filter === 'passes') where.push('s.liked = 0');
  else if (filter === 'mutual') where.push('s.liked = 1 AND m.id IS NOT NULL');

  const rows = await db.all(
    `SELECT s.swiper_id, s.swipee_id, s.liked, s.created_at,
            u1.username AS swiper_username, u1.name AS swiper_name,
            u2.username AS swipee_username, u2.name AS swipee_name,
            m.id AS match_id
     FROM swipes s
     JOIN users u1 ON u1.id = s.swiper_id
     JOIN users u2 ON u2.id = s.swipee_id
     LEFT JOIN matches m ON m.user1_id = LEAST(s.swiper_id, s.swipee_id) AND m.user2_id = GREATEST(s.swiper_id, s.swipee_id)
     WHERE ${where.join(' AND ')}
     ORDER BY s.created_at DESC
     LIMIT ?`,
    limit
  );

  res.json({
    swipes: rows.map((r) => ({
      swiperId: r.swiper_id,
      swiperUsername: r.swiper_username || `user${r.swiper_id}`,
      swiperName: r.swiper_name,
      swipeeId: r.swipee_id,
      swipeeUsername: r.swipee_username || `user${r.swipee_id}`,
      swipeeName: r.swipee_name,
      liked: Boolean(r.liked),
      isMutual: Boolean(r.match_id),
      matchId: r.match_id || null,
      createdAt: r.created_at,
    })),
  });
});

// ============================================================================
// CHAT & MESSAGE MODERATION
// ============================================================================

router.get('/messages', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 60));

  const where = ['1=1'];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    where.push('(ms.body LIKE ? OR su.username LIKE ? OR su.name LIKE ? OR ru.username LIKE ? OR ru.name LIKE ?)');
    params.push(like, like, like, like, like);
  }

  const rows = await db.all(
    `SELECT ms.id, ms.match_id, ms.sender_id, ms.body, ms.is_read, ms.created_at,
            su.username AS sender_username, su.name AS sender_name,
            ru.id AS receiver_id, ru.username AS receiver_username, ru.name AS receiver_name
     FROM messages ms
     JOIN matches m ON m.id = ms.match_id
     JOIN users su ON su.id = ms.sender_id
     JOIN users ru ON ru.id = CASE WHEN m.user1_id = ms.sender_id THEN m.user2_id ELSE m.user1_id END
     WHERE ${where.join(' AND ')}
     ORDER BY ms.id DESC
     LIMIT ?`,
    [...params, limit]
  );

  res.json({
    messages: rows.map((r) => ({
      id: r.id,
      matchId: r.match_id,
      senderId: r.sender_id,
      senderUsername: r.sender_username || `user${r.sender_id}`,
      senderName: r.sender_name,
      receiverId: r.receiver_id,
      receiverUsername: r.receiver_username || `user${r.receiver_id}`,
      receiverName: r.receiver_name,
      body: r.body,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    })),
  });
});

router.delete('/messages/:id', async (req, res) => {
  const id = Number(req.params.id);
  const msg = await db.get('SELECT * FROM messages WHERE id = ?', id);
  if (!msg) throw new HttpError(404, 'Message not found');
  await db.run('DELETE FROM messages WHERE id = ?', id);
  await logAction(req.admin, 'message.delete', 'message', id, `Deleted message #${id} in match #${msg.match_id}`);
  res.json({ ok: true });
});

// ============================================================================
// INTERESTS CATALOG
// ============================================================================

router.get('/interests', async (req, res) => {
  const rows = await db.all(`
    SELECT i.id, i.name, COUNT(ui.user_id) AS userCount
    FROM interests i
    LEFT JOIN user_interests ui ON ui.interest_id = i.id
    GROUP BY i.id, i.name
    ORDER BY userCount DESC, i.name ASC
  `);
  res.json({
    interests: rows.map((r) => ({ id: r.id, name: r.name, userCount: Number(r.userCount || 0) })),
  });
});

router.post('/interests', async (req, res) => {
  const norm = normalizeInterest(req.body?.name || '');
  if (!norm) throw new HttpError(400, 'Interest name cannot be empty');
  const existing = await db.get('SELECT id FROM interests WHERE name = ?', norm);
  if (existing) throw new HttpError(409, `Interest "${norm}" already exists`);
  const r = await db.run('INSERT INTO interests (name) VALUES (?)', norm);
  const id = Number(r.lastInsertRowid);
  await logAction(req.admin, 'interest.create', 'interest', id, `Created interest #${norm}`);
  res.status(201).json({ id, name: norm, userCount: 0 });
});

const renameOrMergeInterestTx = tx(async (id, newName) => {
  const current = await db.get('SELECT * FROM interests WHERE id = ?', id);
  if (!current) throw new HttpError(404, 'Interest not found');
  if (current.name === newName) return { id, name: newName, merged: false };

  const target = await db.get('SELECT * FROM interests WHERE name = ? AND id <> ?', newName, id);
  if (target) {
    await db.run('INSERT IGNORE INTO user_interests (user_id, interest_id) SELECT user_id, ? FROM user_interests WHERE interest_id = ?', target.id, id);
    await db.run('DELETE FROM interests WHERE id = ?', id);
    return { id: target.id, name: newName, merged: true, oldName: current.name };
  }
  await db.run('UPDATE interests SET name = ? WHERE id = ?', newName, id);
  return { id, name: newName, merged: false, oldName: current.name };
});

router.put('/interests/:id', async (req, res) => {
  const id = Number(req.params.id);
  const newName = normalizeInterest(req.body?.name || '');
  if (!newName) throw new HttpError(400, 'Interest name cannot be empty');
  const result = await renameOrMergeInterestTx(id, newName);
  await logAction(
    req.admin,
    'interest.update',
    'interest',
    result.id,
    result.merged ? `Merged #${result.oldName} into #${newName}` : `Renamed #${result.oldName || id} to #${newName}`
  );
  res.json(result);
});

router.delete('/interests/:id', async (req, res) => {
  const id = Number(req.params.id);
  const row = await db.get('SELECT * FROM interests WHERE id = ?', id);
  if (!row) throw new HttpError(404, 'Interest not found');
  await db.run('DELETE FROM interests WHERE id = ?', id);
  await logAction(req.admin, 'interest.delete', 'interest', id, `Deleted interest #${row.name}`);
  res.json({ ok: true });
});

// ============================================================================
// TRUST & SAFETY REPORTS & AUDIT LOGS
// ============================================================================

router.get('/reports', async (req, res) => {
  const status = String(req.query.status || 'all').trim();
  const where = ['1=1'];
  const params = [];
  if (['pending', 'resolved', 'dismissed'].includes(status)) {
    where.push('r.status = ?');
    params.push(status);
  }

  const rows = await db.all(
    `SELECT r.*,
            rep.username AS reporter_username, rep.name AS reporter_name,
            tgt.username AS reported_username, tgt.name AS reported_name, tgt.is_banned AS reported_banned,
            (SELECT filename FROM photos p WHERE p.user_id = tgt.id ORDER BY p.position, p.id LIMIT 1) AS reported_avatar,
            (SELECT 1 FROM messages ms WHERE ms.id = r.message_id) AS msg_exists
     FROM reports r
     LEFT JOIN users rep ON rep.id = r.reporter_id
     JOIN users tgt ON tgt.id = r.reported_id
     WHERE ${where.join(' AND ')}
     ORDER BY FIELD(r.status, 'pending', 'resolved', 'dismissed'), r.created_at DESC
     LIMIT 100`,
    params
  );

  res.json({
    reports: rows.map((r) => ({
      id: r.id,
      targetType: r.target_type || 'account',
      messageId: r.message_id || null,
      matchId: r.match_id || null,
      messageExcerpt: r.message_excerpt || '',
      messageExists: Boolean(r.msg_exists),
      reason: r.reason,
      details: r.details,
      status: r.status,
      adminNote: r.admin_note || '',
      resolvedAt: r.resolved_at,
      createdAt: r.created_at,
      reporter: r.reporter_id ? {
        id: r.reporter_id,
        username: r.reporter_username || `user${r.reporter_id}`,
        name: r.reporter_name,
      } : null,
      reported: {
        id: r.reported_id,
        username: r.reported_username || `user${r.reported_id}`,
        name: r.reported_name,
        isBanned: Boolean(r.reported_banned),
        avatar: toPhotoUrl(r.reported_avatar),
      },
    })),
  });
});

router.post('/reports', async (req, res) => {
  const reportedId = Number(req.body?.reportedId);
  const reason = String(req.body?.reason || '').trim().slice(0, 100);
  const details = String(req.body?.details || '').trim().slice(0, 1000);

  if (!Number.isInteger(reportedId)) throw new HttpError(400, 'Please select a valid user');
  const target = await getUser(reportedId);
  if (!target) throw new HttpError(404, 'Reported user not found');
  if (!reason) throw new HttpError(400, 'Reason is required');

  const r = await db.run(
    "INSERT INTO reports (reporter_id, reported_id, target_type, reason, details) VALUES (NULL, ?, 'account', ?, ?)",
    reportedId, reason, details
  );
  const reportId = Number(r.lastInsertRowid);
  await logAction(req.admin, 'report.create', 'report', reportId, `Filed report on @${target.username || target.id}: ${reason}`);
  res.status(201).json({ id: reportId });
});

router.put('/reports/:id', async (req, res) => {
  const id = Number(req.params.id);
  const report = await db.get('SELECT * FROM reports WHERE id = ?', id);
  if (!report) throw new HttpError(404, 'Report not found');

  const status = String(req.body?.status || '').trim();
  if (!['pending', 'resolved', 'dismissed'].includes(status)) {
    throw new HttpError(400, 'Invalid report status');
  }
  const adminNote = String(req.body?.adminNote || '').trim().slice(0, 255);
  const banUser = Boolean(req.body?.banUser);
  const deleteMessage = Boolean(req.body?.deleteMessage);

  await db.run(
    `UPDATE reports SET status = ?, admin_note = ?, resolved_at = ${status === 'pending' ? 'NULL' : 'CURRENT_TIMESTAMP'} WHERE id = ?`,
    status, adminNote, id
  );

  let deletedMessage = false;
  if (deleteMessage && report.message_id) {
    const delRes = await db.run('DELETE FROM messages WHERE id = ?', report.message_id);
    deletedMessage = Number(delRes.changes || 0) > 0;
  }

  if (banUser) {
    const reason = adminNote || report.reason || 'Suspended after safety review';
    await db.run('UPDATE users SET is_banned = 1, ban_reason = ? WHERE id = ?', reason.slice(0, 255), report.reported_id);
    kickUserSockets(req, report.reported_id, 'banned');
  }

  await logAction(
    req.admin,
    'report.resolve',
    'report',
    id,
    `Marked report #${id} as ${status}${deletedMessage ? ` + deleted msg #${report.message_id}` : ''}${banUser ? ' + banned user #' + report.reported_id : ''}`
  );
  res.json({ ok: true, status, bannedUser: banUser, deletedMessage });
});

router.get('/logs', async (req, res) => {
  const rows = await db.all('SELECT * FROM admin_logs ORDER BY id DESC LIMIT 150');
  res.json({
    logs: rows.map((l) => ({
      id: l.id,
      adminId: l.admin_id,
      adminName: l.admin_name,
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      details: l.details,
      createdAt: l.created_at,
    })),
  });
});

// ============================================================================
// ADMIN ACCOUNTS & SECURITY SETTINGS
// ============================================================================

router.put('/settings/password', async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!currentPassword || newPassword.length < 6) {
    throw new HttpError(400, 'Current password required and new password must be at least 6 characters');
  }
  const ok = await bcrypt.compare(currentPassword, req.admin.password_hash);
  if (!ok) throw new HttpError(401, 'Current password is incorrect');

  const hash = await bcrypt.hash(newPassword, 10);
  await db.run('UPDATE admins SET password_hash = ? WHERE id = ?', hash, req.admin.id);
  await logAction(req.admin, 'admin.password_change', 'admin', req.admin.id, 'Updated own password');
  res.json({ ok: true });
});

router.get('/admins', requireSuperadmin, async (req, res) => {
  const rows = await db.all('SELECT id, username, role, last_login_at, created_at FROM admins ORDER BY id ASC');
  res.json({ admins: rows.map(sanitizeAdmin) });
});

router.post('/admins', requireSuperadmin, async (req, res) => {
  const username = normalizeUsername(req.body?.username || '');
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'moderator' ? 'moderator' : 'superadmin';

  if (!username || username.length < 2) throw new HttpError(400, 'Username must be at least 2 characters');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (await db.get('SELECT 1 FROM admins WHERE LOWER(username) = ?', username)) {
    throw new HttpError(409, 'Admin username already exists');
  }

  const hash = await bcrypt.hash(password, 10);
  const r = await db.run('INSERT INTO admins (username, password_hash, role) VALUES (?, ?, ?)', username, hash, role);
  const created = await db.get('SELECT * FROM admins WHERE id = ?', Number(r.lastInsertRowid));
  await logAction(req.admin, 'admin.create', 'admin', created.id, `Created ${role} "${username}"`);
  res.status(201).json({ admin: sanitizeAdmin(created) });
});

router.delete('/admins/:id', requireSuperadmin, async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.admin.id) throw new HttpError(400, 'You cannot delete your own active admin account');
  const target = await db.get('SELECT * FROM admins WHERE id = ?', id);
  if (!target) throw new HttpError(404, 'Admin account not found');
  if (target.role === 'superadmin') {
    const countRow = await db.get("SELECT COUNT(*) AS c FROM admins WHERE role = 'superadmin'");
    if (Number(countRow?.c || 0) <= 1) {
      throw new HttpError(400, 'Cannot remove the last remaining superadmin');
    }
  }
  await db.run('DELETE FROM admins WHERE id = ?', id);
  await logAction(req.admin, 'admin.delete', 'admin', id, `Removed ${target.role} "${target.username}"`);
  res.json({ ok: true });
});

module.exports = router;

