const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { HttpError, publicProfile, getUser } = require('../utils');

const router = express.Router();
router.use(requireAuth);

async function loadMatch(matchId, userId) {
  const m = await db.get(
    'SELECT * FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)',
    Number(matchId), userId, userId
  );
  if (!m) throw new HttpError(404, 'Match not found');
  m.otherId = m.user1_id === userId ? m.user2_id : m.user1_id;
  return m;
}

const toMessage = (r) => ({
  id: r.id,
  matchId: r.match_id,
  senderId: r.sender_id,
  body: r.body,
  isRead: Boolean(r.is_read),
  createdAt: r.created_at,
});

router.get('/', async (req, res) => {
  const uid = req.user.id;
  const rows = await db.all(
    `SELECT m.id, m.created_at,
       CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END AS other_id,
       lm.body AS last_body, lm.sender_id AS last_sender, lm.is_read AS last_is_read, lm.created_at AS last_at,
       (SELECT COUNT(*) FROM messages um WHERE um.match_id = m.id AND um.sender_id <> ? AND um.is_read = 0) AS unread_count
     FROM matches m
     LEFT JOIN messages lm ON lm.id = (SELECT MAX(id) FROM messages WHERE match_id = m.id)
     WHERE m.user1_id = ? OR m.user2_id = ?
     ORDER BY COALESCE(lm.created_at, m.created_at) DESC`,
    uid, uid, uid, uid
  );

  const matches = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      createdAt: r.created_at,
      unreadCount: Number(r.unread_count || 0),
      user: await publicProfile(await getUser(r.other_id)),
      lastMessage: r.last_body == null ? null : {
        body: r.last_body,
        senderId: r.last_sender,
        isRead: Boolean(r.last_is_read),
        createdAt: r.last_at,
      },
    }))
  );
  res.json({ matches });
});

router.get('/:id', async (req, res) => {
  const m = await loadMatch(req.params.id, req.user.id);
  const marked = await db.run(
    'UPDATE messages SET is_read = 1 WHERE match_id = ? AND sender_id <> ? AND is_read = 0',
    m.id, req.user.id
  );
  if (marked.changes > 0) {
    req.app.get('io').to(`user:${m.otherId}`).emit('read', { matchId: m.id });
  }
  const rows = await db.all(
    'SELECT * FROM (SELECT * FROM messages WHERE match_id = ? ORDER BY id DESC LIMIT 300) AS sub ORDER BY id',
    m.id
  );
  res.json({
    match: { id: m.id, createdAt: m.created_at, user: await publicProfile(await getUser(m.otherId)) },
    messages: rows.map(toMessage),
  });
});

router.post('/:id/messages', async (req, res) => {
  const m = await loadMatch(req.params.id, req.user.id);
  const body = String(req.body?.body ?? '').trim().slice(0, 1000);
  if (!body) throw new HttpError(400, 'Message cannot be empty');

  const r = await db.run('INSERT INTO messages (match_id, sender_id, body) VALUES (?, ?, ?)', m.id, req.user.id, body);
  const msgRow = await db.get('SELECT * FROM messages WHERE id = ?', Number(r.lastInsertRowid));
  const message = toMessage(msgRow);

  req.app.get('io')
    .to(`user:${m.otherId}`)
    .to(`user:${req.user.id}`)
    .emit('message', { message, from: { id: req.user.id, name: req.user.name } });

  res.status(201).json({ message });
});

router.delete('/:id', async (req, res) => {
  const m = await loadMatch(req.params.id, req.user.id);
  await db.run('DELETE FROM matches WHERE id = ?', m.id);
  req.app.get('io').to(`user:${m.otherId}`).emit('unmatch', { matchId: m.id });
  res.json({ ok: true });
});

module.exports = { router, loadMatch };
