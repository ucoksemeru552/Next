const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { HttpError, dateYearsAgo, normalizeInterest, getInterests, publicProfile, getUser } = require('../utils');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const me = req.user;
  const interest = normalizeInterest(req.query.interest || '');
  const typeFilter = String(req.query.type || '').trim();
  const q = String(req.query.q || '').trim();
  const region = String(req.query.region || '').trim();

  const params = [
    me.id, me.id, me.id,
    me.interested_in, me.interested_in,
    me.gender,
    dateYearsAgo(me.age_min),
    dateYearsAgo(me.age_max + 1),
  ];

  let sql = `
    SELECT u.*,
      (SELECT COUNT(*) FROM user_interests a
         JOIN user_interests b ON a.interest_id = b.interest_id
        WHERE a.user_id = u.id AND b.user_id = ?) AS shared
    FROM users u
    WHERE u.id <> ?
      AND u.is_banned = 0
      AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.swiper_id = ? AND s.swipee_id = u.id)
      AND (? = 'everyone' OR u.gender = ?)
      AND (u.interested_in = 'everyone' OR u.interested_in = ?)
      AND u.birthdate <= ? AND u.birthdate > ?`;

  if (interest) {
    sql += `
      AND EXISTS (SELECT 1 FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
                  WHERE ui.user_id = u.id AND i.name = ?)`;
    params.push(interest);
  }
  if (typeFilter) {
    sql += `
      AND (LOWER(u.user_type) = LOWER(?)
           OR EXISTS (SELECT 1 FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
                      WHERE ui.user_id = u.id AND LOWER(i.name) = LOWER(?)))`;
    params.push(typeFilter, typeFilter);
  }
  if (region) {
    sql += `
      AND LOWER(u.region) = LOWER(?)`;
    params.push(region);
  }
  if (q) {
    const like = `%${q}%`;
    sql += `
      AND (u.username LIKE ? OR u.name LIKE ? OR u.user_type LIKE ? OR u.bio LIKE ? OR u.job LIKE ? OR u.location LIKE ?
           OR EXISTS (SELECT 1 FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
                      WHERE ui.user_id = u.id AND i.name LIKE ?))`;
    params.push(like, like, like, like, like, like, like);
  }
  sql += ' ORDER BY u.is_boosted DESC, shared DESC, RAND() LIMIT 20';

  const [mineList, rows] = await Promise.all([
    getInterests(me.id),
    db.all(sql, params),
  ]);
  const mine = new Set(mineList);

  const profiles = await Promise.all(
    rows.map(async (row) => {
      const p = await publicProfile(row);
      return { ...p, sharedInterests: p.interests.filter((i) => mine.has(i)) };
    })
  );

  res.json({ profiles });
});

router.post('/swipe', async (req, res) => {
  const me = req.user;
  const targetId = Number(req.body?.targetId);
  const liked = Boolean(req.body?.liked);

  if (!Number.isInteger(targetId) || targetId === me.id) throw new HttpError(400, 'Invalid target');
  const target = await getUser(targetId);
  if (!target) throw new HttpError(404, 'User not found');

  await db.run(
    `INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE liked = VALUES(liked), created_at = UTC_TIMESTAMP()`,
    me.id, targetId, liked ? 1 : 0
  );

  let match = null;
  if (liked) {
    const likedBack = await db.get(
      'SELECT 1 FROM swipes WHERE swiper_id = ? AND swipee_id = ? AND liked = 1',
      targetId, me.id
    );

    if (likedBack) {
      const [a, b] = me.id < targetId ? [me.id, targetId] : [targetId, me.id];
      const created = await db.run('INSERT IGNORE INTO matches (user1_id, user2_id) VALUES (?, ?)', a, b);
      const row = await db.get('SELECT * FROM matches WHERE user1_id = ? AND user2_id = ?', a, b);
      match = { id: row.id, user: await publicProfile(target) };

      if (created.changes > 0) {
        req.app.get('io').to(`user:${targetId}`).emit('match', { id: row.id, user: await publicProfile(me) });
      }
    }
  }

  res.json({ liked, match });
});

router.post('/rewind', async (req, res) => {
  const all = Boolean(req.query.all) || Boolean(req.body?.all);
  if (all) {
    const rAll = await db.run('DELETE FROM swipes WHERE swiper_id = ?', req.user.id);
    return res.json({ restored: Number(rAll.changes), mode: 'all' });
  }

  const r = await db.run('DELETE FROM swipes WHERE swiper_id = ? AND liked = 0', req.user.id);
  if (r.changes === 0) {
    const rFallback = await db.run('DELETE FROM swipes WHERE swiper_id = ?', req.user.id);
    return res.json({ restored: Number(rFallback.changes), mode: 'all' });
  }

  res.json({ restored: Number(r.changes), mode: 'passes' });
});

router.post('/reset-deck', async (req, res) => {
  const r = await db.run('DELETE FROM swipes WHERE swiper_id = ?', req.user.id);
  res.json({ restored: Number(r.changes) });
});

router.post('/report', async (req, res) => {
  const b = req.body || {};
  const reason = String(b.reason || '').trim().slice(0, 100);
  const details = String(b.details || '').trim().slice(0, 1000);
  const alsoPass = Boolean(b.alsoPass);
  const alsoUnmatch = Boolean(b.alsoUnmatch);

  if (!reason) throw new HttpError(400, 'Please select a reason');

  let targetType = 'account';
  let finalReportedId = Number(b.reportedId);
  let finalMessageId = null;
  let finalMatchId = null;
  let excerpt = '';

  if (b.messageId) {
    const msgId = Number(b.messageId);
    if (!Number.isInteger(msgId) || msgId <= 0) throw new HttpError(400, 'Invalid message');
    const msg = await db.get(
      `SELECT ms.id, ms.match_id, ms.sender_id, ms.body, m.user1_id, m.user2_id
       FROM messages ms
       JOIN matches m ON m.id = ms.match_id
       WHERE ms.id = ?`,
      msgId
    );
    if (!msg) throw new HttpError(404, 'Message not found');
    if (msg.user1_id !== req.user.id && msg.user2_id !== req.user.id) {
      throw new HttpError(403, 'You cannot report messages outside your matches');
    }
    if (msg.sender_id === req.user.id) {
      throw new HttpError(400, 'You cannot report your own message');
    }
    targetType = 'message';
    finalReportedId = msg.sender_id;
    finalMessageId = msg.id;
    finalMatchId = msg.match_id;
    excerpt = String(msg.body || '').slice(0, 500);
  } else {
    if (!Number.isInteger(finalReportedId) || finalReportedId === req.user.id) {
      throw new HttpError(400, 'Invalid target user');
    }
    const target = await getUser(finalReportedId);
    if (!target) throw new HttpError(404, 'User not found');
    if (b.matchId) {
      const mId = Number(b.matchId);
      const validMatch = Number.isInteger(mId) && await db.get(
        'SELECT id FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)',
        mId, req.user.id, req.user.id
      );
      if (validMatch) finalMatchId = validMatch.id;
    }
  }

  const r = await db.run(
    `INSERT INTO reports (reporter_id, reported_id, target_type, message_id, match_id, message_excerpt, reason, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    req.user.id, finalReportedId, targetType, finalMessageId, finalMatchId, excerpt, reason, details
  );

  if (alsoPass) {
    await db.run(
      `INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 0)
       ON DUPLICATE KEY UPDATE liked = 0, created_at = UTC_TIMESTAMP()`,
      req.user.id, finalReportedId
    );
  }

  let unmatched = false;
  if (alsoUnmatch) {
    const matchRow = await db.get(
      'SELECT id FROM matches WHERE user1_id = LEAST(?, ?) AND user2_id = GREATEST(?, ?)',
      req.user.id, finalReportedId, req.user.id, finalReportedId
    );
    if (matchRow) {
      await db.run('DELETE FROM matches WHERE id = ?', matchRow.id);
      req.app.get('io').to(`user:${finalReportedId}`).emit('unmatch', { matchId: matchRow.id });
      unmatched = true;
    }
  }

  res.status(201).json({ id: Number(r.lastInsertRowid), ok: true, unmatched });
});

module.exports = router;

