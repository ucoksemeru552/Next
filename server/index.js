require("dotenv").config();
const path = require('path');
const http = require('http');
const express = require('express');
require('express-async-errors');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const { WebSocketServer, WebSocket } = require('ws');

const { PORT, ROOT, UPLOAD_DIR, DB_CONFIG } = require('./config');
const { initDb } = require('./db');
const { COOKIE, verifyToken, parseCookies } = require('./auth');
const { getUser } = require('./utils');
const { loadMatch } = require('./routes/matches');

const app = express();
const server = http.createServer(app);

// Realtime WebSocket setup (fast, zero native-addon dependencies)
const wss = new WebSocketServer({ server, path: '/ws' });
const userSockets = new Map(); // userId -> Set of WebSockets

function sendToUser(userId, event, data) {
  const sockets = userSockets.get(Number(userId));
  if (!sockets) return;
  const msg = JSON.stringify({ event, data });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function broadcastRoom(room, event, data) {
  if (room.startsWith('user:')) {
    const uid = Number(room.slice(5));
    sendToUser(uid, event, data);
  }
}

// Emulate socket.io .to().emit() interface for routes
const ioEmulator = {
  to(room) {
    return {
      to(room2) {
        return {
          emit(event, data) {
            broadcastRoom(room, event, data);
            broadcastRoom(room2, event, data);
          },
        };
      },
      emit(event, data) {
        broadcastRoom(room, event, data);
      },
    };
  },
};
app.set('io', ioEmulator);
app.set('userSockets', userSockets);
app.set('sendToUser', sendToUser);

wss.on('connection', async (ws, req) => {
  const cookies = parseCookies(req.headers.cookie);
  const userId = verifyToken(cookies[COOKIE]);
  if (!userId) {
    ws.close(4001, 'unauthorized');
    return;
  }
  const user = await getUser(userId).catch(() => null);
  if (!user || user.is_banned) {
    ws.close(4003, 'forbidden');
    return;
  }

  ws.userId = userId;
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(ws);

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.event === 'typing' && msg.matchId) {
        const m = await loadMatch(msg.matchId, ws.userId);
        sendToUser(m.otherId, 'typing', { matchId: m.id });
      }
    } catch {
      // ignore invalid payload
    }
  });

  ws.on('close', () => {
    const set = userSockets.get(userId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) userSockets.delete(userId);
    }
  });
});

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// User uploads
app.use('/uploads', express.static(UPLOAD_DIR, {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  },
}));
app.use(express.static(path.join(ROOT, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    } else if (filePath.endsWith(`${path.sep}sw.js`)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// Admin Portal Page
app.get(['/admin', '/admin/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(ROOT, 'public', 'admin.html'));
});

// API Routes
app.use('/api/admin', require('./routes/admin'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/interests', require('./routes/interests'));
app.use('/api/discover', require('./routes/discover'));
app.use('/api/matches', require('./routes/matches').router);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Global error handler
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller' : err.message;
    return res.status(400).json({ error: msg });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (!err.expose) console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong' });
});

async function startServer() {
  await initDb();
  server.listen(PORT, '0.0.0.0', () => {
    console.error(`\n  🔥 Kampus Match running at http://localhost:${PORT} (MariaDB: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database})\n`);
  });
}

startServer().catch((err) => {
  console.error('Failed to initialize MariaDB:', err);
  process.exit(1);
});
