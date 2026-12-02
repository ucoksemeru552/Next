const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config');
const { getUser } = require('./utils');

const COOKIE = 'token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, JWT_SECRET, { expiresIn: '7d' });
}

function verifyToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return Number(payload.sub) || null;
  } catch {
    return null;
  }
}

function setAuthCookie(res, userId) {
  res.cookie(COOKIE, signToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_MS,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE);
}

async function requireAuth(req, res, next) {
  const userId = verifyToken(req.cookies?.[COOKIE]);
  const user = userId && (await getUser(userId));
  if (!user) {
    clearAuthCookie(res);
    return res.status(401).json({ error: 'Please log in' });
  }
  if (user.is_banned) {
    clearAuthCookie(res);
    return res.status(403).json({
      error: user.ban_reason ? `Account suspended: ${user.ban_reason}` : 'Your account has been suspended',
    });
  }
  req.user = user;
  next();
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

module.exports = { COOKIE, verifyToken, setAuthCookie, clearAuthCookie, requireAuth, parseCookies };
