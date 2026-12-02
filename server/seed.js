/**
 * Resets the MariaDB database (Farrel_NextDB) and fills it with university demo users.
 * Run: npm run seed
 * Demo login: demo@kampus.test / password123
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { UPLOAD_DIR } = require('./config');
const { pool, db, tx, initDb } = require('./db');

const PASSWORD = 'password123';

const DEMO = {
  name: 'Demo', email: 'demo@kampus.test', gender: 'man', birthdate: '2000-05-20',
  location: 'Jakarta', job: 'Student · CS', bio: 'Exploring campus cafés and looking for study buddies & travel partners ☕✈️',
  interests: ['coffee', 'hiking', 'music', 'travel', 'photography'],
  photos: ['/avatars/p16.jpg', '/avatars/p01.jpg', '/avatars/p19.jpg'],
};

// [name, gender, birthdate, location, job, bio, interests, photos]
const PEOPLE = [
  [
    'Aisha', 'woman', '2001-04-12', 'Jakarta', 'Med student · UI',
    'Coffee addict & weekend hiker. Looking for someone to explore new hidden-gem cafés with ☕🏔️',
    ['coffee', 'hiking', 'photography', 'travel'],
    ['/avatars/p03.jpg', '/avatars/p20.jpg'],
  ],
  [
    'Budi', 'man', '1999-09-03', 'Bandung', 'Software Engineer · ITB',
    'I write code by day and play acoustic guitar by night 🎸 Always up for late-night food runs.',
    ['coding', 'guitar', 'gaming', 'coffee'],
    ['/avatars/p05.jpg', '/avatars/p16.jpg'],
  ],
  [
    'Citra', 'woman', '2000-01-22', 'Yogyakarta', 'Architecture · UGM',
    'Sketchbook always in my tote bag. Show me your favourite street food spot or brutalist building.',
    ['art', 'food', 'travel', 'architecture'],
    ['/avatars/p07.jpg', '/avatars/p17.jpg'],
  ],
  [
    'Dimas', 'man', '1998-06-15', 'Surabaya', 'Barista & Industrial Eng · ITS',
    'Latte art enthusiast & vinyl collector. Let us trade playlists.',
    ['coffee', 'music', 'cycling', 'film'],
    ['/avatars/p09.jpg', '/avatars/p18.jpg'],
  ],
  [
    'Eka', 'nonbinary', '2002-11-30', 'Bali', 'Yoga Instructor · Udayana',
    'Sunrise beach yoga, sunset surf sessions 🌊 Living mindfully and sustainably.',
    ['yoga', 'surfing', 'vegan', 'meditation'],
    ['/avatars/p11.jpg', '/avatars/p12.jpg'],
  ],
  [
    'Fajar', 'man', '2000-03-08', 'Jakarta', 'Law student · UI',
    'Debate club captain. Will playfully argue about which campus canteen has the best nasi goreng.',
    ['debate', 'food', 'basketball', 'reading'],
    ['/avatars/p06.jpg', '/avatars/p19.jpg'],
  ],
  [
    'Gita', 'woman', '2001-07-19', 'Malang', 'Visual Arts · UB',
    'Golden hour chaser with a 35mm film camera 📷 Tell me your favourite album of all time.',
    ['photography', 'hiking', 'travel', 'music'],
    ['/avatars/p13.jpg', '/avatars/p14.jpg'],
  ],
  [
    'Hana', 'woman', '1997-12-01', 'Jakarta', 'Product Designer · Binus',
    'Figma shortcuts, house plants, and matcha lattes. Designing digital things people love.',
    ['design', 'plants', 'pilates', 'coffee'],
    ['/avatars/p15.jpg', '/avatars/p20.jpg'],
  ],
  [
    'Indra', 'man', '1996-02-27', 'Medan', 'Culinary Arts & Business',
    'I will cook authentic pasta and rendang for you. Food is my undisputed love language.',
    ['cooking', 'food', 'travel', 'football'],
    ['/avatars/p10.jpg', '/avatars/p05.jpg'],
  ],
  [
    'Jasmine', 'woman', '2003-05-05', 'Semarang', 'Psychology · Undip',
    'Tell me your MBTI and astrology chart. Cat mom of two orange tabbies 🐱',
    ['reading', 'cats', 'psychology', 'k-pop'],
    ['/avatars/p08.jpg', '/avatars/p03.jpg'],
  ],
  [
    'Kevin', 'man', '2001-10-10', 'Bandung', 'Informatics · Telkom',
    'Ranked Valorant grinder & ramen seeker. Need a duo for both games and food hunts.',
    ['gaming', 'anime', 'food', 'coding'],
    ['/avatars/p18.jpg', '/avatars/p01.jpg'],
  ],
  [
    'Laras', 'woman', '1999-08-14', 'Yogyakarta', 'Performing Arts · ISI',
    'Traditional Javanese & contemporary dance 💃 Music festivals and art exhibitions are my jam.',
    ['dance', 'music', 'art', 'yoga'],
    ['/avatars/p04.jpg', '/avatars/p15.jpg'],
  ],
  [
    'Maya', 'woman', '2000-02-02', 'Bali', 'Marine Biology · Udayana',
    'Saving sea turtles & coral reefs 🐢 Certified rescue diver. Sun-kissed 24/7.',
    ['surfing', 'diving', 'travel', 'photography'],
    ['/avatars/p14.jpg', '/avatars/p17.jpg'],
  ],
  [
    'Nanda', 'man', '2002-04-21', 'Jakarta', 'Film Directing · IKJ',
    'Letterboxd is my diary. Let us watch Wong Kar-wai films and discuss cinematography over black coffee.',
    ['film', 'photography', 'music', 'coffee'],
    ['/avatars/p02.jpg', '/avatars/p09.jpg'],
  ],
];

const SEED_TYPES = {
  demo: 'Lover', aisha: 'Girly', budi: 'Musician', citra: 'Perfectionist',
  dimas: 'Manly', eka: 'Athlete', fajar: 'Funny', gita: 'Feminist',
  hana: 'Perfectionist', indra: 'Manly', jasmine: 'Girly', kevin: 'Funny',
  laras: 'Musician', maya: 'Athlete', nanda: 'Lover',
};

async function createUser(p, hash) {
  const handle = (p.username || p.email.split('@')[0]).toLowerCase();
  const userType = p.userType || SEED_TYPES[handle] || '';
  const res = await db.run(
    `INSERT INTO users (username, email, password_hash, phone, name, birthdate, gender, interested_in, user_type, bio, job, location)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'everyone', ?, ?, ?, ?)`,
    handle, p.email, hash, p.phone || '', p.name, p.birthdate, p.gender, userType, p.bio, p.job, p.location
  );
  const id = Number(res.lastInsertRowid);

  const photos = p.photos || [];
  for (let idx = 0; idx < photos.length; idx++) {
    await db.run('INSERT INTO photos (user_id, filename, position) VALUES (?, ?, ?)', id, photos[idx], idx);
  }
  for (const name of p.interests) {
    await db.run('INSERT IGNORE INTO interests (name) VALUES (?)', name);
    const row = await db.get('SELECT id FROM interests WHERE name = ?', name);
    await db.run('INSERT IGNORE INTO user_interests (user_id, interest_id) VALUES (?, ?)', id, row.id);
  }
  return id;
}

const seedTx = tx(async () => {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const demoId = await createUser(DEMO, hash);

  const ids = [];
  for (const [name, gender, birthdate, location, job, bio, interests, photos] of PEOPLE) {
    const uid = await createUser(
      { name, gender, birthdate, location, job, bio, interests, photos, email: `${name.toLowerCase()}@kampus.test` },
      hash
    );
    ids.push(uid);
  }

  for (let i = 0; i < ids.length; i++) {
    if (i % 2 === 0) {
      await db.run('INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 1)', ids[i], demoId);
    }
  }

  const aisha = ids[0];
  await db.run('INSERT INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 1)', demoId, aisha);
  const [a, b] = demoId < aisha ? [demoId, aisha] : [aisha, demoId];
  const mRes = await db.run('INSERT INTO matches (user1_id, user2_id) VALUES (?, ?)', a, b);
  const matchId = Number(mRes.lastInsertRowid);

  await db.run(
    'INSERT INTO messages (match_id, sender_id, body, created_at) VALUES (?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 20 MINUTE))',
    matchId, aisha, 'Hey! I saw you like hiking too 🏔️'
  );
  await db.run(
    'INSERT INTO messages (match_id, sender_id, body, created_at) VALUES (?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE))',
    matchId, demoId, 'Yes! Have you been to Mount Papandayan?'
  );
  await db.run(
    'INSERT INTO messages (match_id, sender_id, body, created_at) VALUES (?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))',
    matchId, aisha, 'Not yet, but it is on my list! Coffee first though? ☕'
  );

  return ids.length + 1;
});

async function seedDatabase({ forceReset = false } = {}) {
  await initDb();
  const existing = await db.get('SELECT COUNT(*) AS count FROM users');
  if (!forceReset && Number(existing?.count) > 0) {
    return 0;
  }

  if (forceReset) {
    if (fs.existsSync(UPLOAD_DIR)) {
      for (const f of fs.readdirSync(UPLOAD_DIR)) fs.rmSync(path.join(UPLOAD_DIR, f), { force: true });
    } else {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    const conn = await pool.getConnection();
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const tbl of ['messages', 'matches', 'swipes', 'user_interests', 'interests', 'photos', 'users']) {
        await conn.query(`TRUNCATE TABLE ${tbl}`);
      }
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    } finally {
      conn.release();
    }
  }

  return seedTx();
}

if (require.main === module) {
  seedDatabase({ forceReset: true })
    .then(async (count) => {
      console.log(`Seeded ${count} users into MariaDB (Farrel_NextDB)!`);
      console.log(`Demo login: ${DEMO.email} / ${PASSWORD}`);
      await pool.end();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
