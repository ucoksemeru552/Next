/**
 * Populates a massive, authentic directory of 60+ Indonesian university student candidates.
 * Run: node server/populate_massive_candidates.js
 */
const bcrypt = require('bcryptjs');
const { db, tx } = require('./db');

const PASSWORD_HASH = bcrypt.hashSync('password123', 10);

const PROFILES = [
  // 1 - 10
  {
    name: 'Aisha', gender: 'woman', birthdate: '2002-04-12', location: 'Jakarta Selatan', job: 'Med Student · UI Depok',
    bio: 'Coffee addict & weekend hiker. Surviving anatomy lab with 3 cups of cold brew daily. Looking for someone to explore hidden-gem cafés with ☕🏔️',
    interests: ['coffee', 'hiking', 'photography', 'travel', 'food'],
    photos: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Budi', gender: 'man', birthdate: '2001-09-03', location: 'Bandung', job: 'Software Eng · ITB Bandung',
    bio: 'I write code by day and play acoustic indie-rock by night 🎸 Down for late night warmindo runs or discussing distributed systems.',
    interests: ['coding', 'music', 'gaming', 'coffee', 'food'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Citra', gender: 'woman', birthdate: '2002-01-22', location: 'Yogyakarta', job: 'Architecture · UGM Jogja',
    bio: 'Sketchbook always in my tote bag. Show me your favourite brutalist building or grab iced matcha with me at Tempo Gelato 🍵🏛️',
    interests: ['art', 'food', 'travel', 'architecture', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Dimas', gender: 'man', birthdate: '2000-06-15', location: 'Surabaya', job: 'Industrial Eng · ITS Surabaya',
    bio: 'Part-time barista & vinyl record collector. Tell me your top 3 albums and let us go on a road trip with windows down 🚗📻',
    interests: ['coffee', 'music', 'cycling', 'film', 'thrifting'],
    photos: [
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Eka', gender: 'nonbinary', birthdate: '2003-11-30', location: 'Denpasar', job: 'Yoga & Ecology · Udayana Bali',
    bio: 'Sunrise beach yoga, sunset surf sessions 🌊 Living sustainably and looking for positive vibrations and good books.',
    interests: ['yoga', 'surfing', 'travel', 'cats', 'photography'],
    photos: [
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Fajar', gender: 'man', birthdate: '2001-03-08', location: 'Depok', job: 'Law Student · UI Depok',
    bio: 'Debate club captain. Will playfully argue about which campus canteen serves the ultimate nasi gila. Sunday basketball enthusiast 🏀',
    interests: ['food', 'reading', 'travel', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Gita', gender: 'woman', birthdate: '2002-07-19', location: 'Malang', job: 'Visual Arts · UB Malang',
    bio: 'Golden hour chaser with a 35mm film camera 📷 Let us explore mountain views in Batu or thrift oversized vintage sweaters.',
    interests: ['photography', 'hiking', 'travel', 'music', 'art'],
    photos: [
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Hana', gender: 'woman', birthdate: '2001-12-01', location: 'Jakarta Barat', job: 'Product Design · Binus Anggrek',
    bio: 'Figma shortcuts, house plants, and matcha lattes. Designing digital things people love. Can teach you how to make sourdough 🍞',
    interests: ['design', 'coffee', 'pilates', 'food', 'coding'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Indra', gender: 'man', birthdate: '2000-02-27', location: 'Jakarta Selatan', job: 'Culinary Arts & Business · Prasmul',
    bio: 'I cook authentic carbonara, beef rendang, and matcha cookies. Food is undeniably my love language 🍝 Let us cook together!',
    interests: ['cooking', 'food', 'travel', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Jasmine', gender: 'woman', birthdate: '2003-05-05', location: 'Semarang', job: 'Psychology · Undip Semarang',
    bio: 'Tell me your MBTI and astrology chart! Proud mom of two orange tabby cats 🐱 Let us get iced coffee and talk about life.',
    interests: ['reading', 'cats', 'coffee', 'music'],
    photos: [
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },

  // 11 - 20
  {
    name: 'Kevin', gender: 'man', birthdate: '2002-10-10', location: 'Bandung', job: 'Informatics · Telkom University',
    bio: 'Ranked Valorant grinder & ramen seeker. Need a duo for both ranked matches and midnight culinary adventures 🍜🎮',
    interests: ['gaming', 'anime', 'food', 'coding'],
    photos: [
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Laras', gender: 'woman', birthdate: '2001-08-14', location: 'Yogyakarta', job: 'Performing Arts · ISI Jogja',
    bio: 'Contemporary dancer 💃 Joy Division on vinyl, indie film screenings, and evening walks at Alun-Alun Kidul.',
    interests: ['art', 'music', 'yoga', 'travel', 'film'],
    photos: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Maya', gender: 'woman', birthdate: '2002-02-02', location: 'Jimbaran', job: 'Marine Science · Udayana Bali',
    bio: 'Saving sea turtles & coral reefs 🐢 Certified rescue diver. Sun-kissed 24/7, lets go snorkeling in Nusa Penida!',
    interests: ['surfing', 'travel', 'photography', 'yoga'],
    photos: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Nanda', gender: 'man', birthdate: '2001-04-21', location: 'Jakarta Pusat', job: 'Film Directing · IKJ Jakarta',
    bio: 'Letterboxd is my personal diary. Let us watch Wong Kar-wai & A24 movies and dissect cinematographic color palettes over Americano 🎬',
    interests: ['film', 'photography', 'music', 'coffee', 'art'],
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Nabila', gender: 'woman', birthdate: '2003-03-17', location: 'Depok', job: 'Psychology · UI Depok',
    bio: 'Loves iced Spanish latte, journaling, and campus lake sunsets. Looking for someone to co-work with at Perpusat UI 📚☕',
    interests: ['coffee', 'reading', 'cats', 'food'],
    photos: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Arka', gender: 'man', birthdate: '2002-06-25', location: 'Jakarta Selatan', job: 'Computer Science · UI Depok',
    bio: 'Building open-source apps and breaking production on Fridays. Bouldering at BSD on weekends 🧗 Let us grab gelato!',
    interests: ['coding', 'bouldering', 'coffee', 'gaming'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Clarissa', gender: 'woman', birthdate: '2002-08-30', location: 'Bandung', job: 'Architecture · ITB Bandung',
    bio: 'Perpetually caffeinated architecture major. Show me your playlist and I will judge your personality with love 🎧✨',
    interests: ['art', 'music', 'design', 'coffee', 'thrifting'],
    photos: [
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Jonathan', gender: 'man', birthdate: '2001-11-12', location: 'Bandung', job: 'Electrical Eng · ITB Bandung',
    bio: 'Robotics team member. Can solder a microchip or assemble IKEA furniture in 10 minutes flat. Also plays keyboard 🎹',
    interests: ['music', 'coding', 'gaming', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Valerie', gender: 'woman', birthdate: '2003-01-19', location: 'Jatinangor', job: 'Comm Science · Unpad Bandung',
    bio: 'Podcast host and matcha enthusiast. Let us drive up to Dago Pakar for cold weather and hot chocolate ☕🧥',
    interests: ['matcha', 'travel', 'food', 'music', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Farhan', gender: 'man', birthdate: '2001-05-18', location: 'Yogyakarta', job: 'Philosophy · UGM Jogja',
    bio: 'Reading Albert Camus in indie coffee shops. Let us talk about existentialism or just get soto ayam in Sagan 🍲',
    interests: ['reading', 'coffee', 'food', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },

  // 21 - 30
  {
    name: 'Tasya', gender: 'woman', birthdate: '2002-12-04', location: 'Depok', job: 'Pharmacy · UI Depok',
    bio: 'Passionate about skincare formulation & Pilates. Looking for a weekend brunch buddy who loves avocado toast 🥑✨',
    interests: ['pilates', 'food', 'coffee', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Bryan', gender: 'man', birthdate: '2000-10-28', location: 'Tangerang', job: 'Fintech & Marketing · Prasmul BSD',
    bio: 'Loves tennis, gym workouts, and early morning espresso. Pitch me your wild startup idea over brunch 🎾☕',
    interests: ['gym', 'coffee', 'travel', 'food'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Alisha', gender: 'woman', birthdate: '2003-09-14', location: 'Bogor', job: 'Veterinary Med · IPB Bogor',
    bio: 'Will stop in the middle of campus to pet every dog and cat. Let us go trekking in Sentul hills or find the best bakso in Bogor 🐾⛰️',
    interests: ['cats', 'dogs', 'hiking', 'food', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Rendy', gender: 'man', birthdate: '2001-07-07', location: 'Yogyakarta', job: 'Forestry · UGM Jogja',
    bio: 'Camping in Kaliurang, stargazing, and playing acoustic ukulele. Plant parent to 14 ferns and counting 🌿⛺',
    interests: ['hiking', 'travel', 'music', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Jessica', gender: 'woman', birthdate: '2002-05-23', location: 'Tangerang', job: 'Music Conservatory · UPH Karawaci',
    bio: 'Classical pianist & Broadway nerd 🎹 Show me your favourite movie soundtrack or let us sing karaoke until 2 AM!',
    interests: ['music', 'art', 'film', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Bayu', gender: 'man', birthdate: '2002-02-14', location: 'Surabaya', job: 'Informatics · ITS Surabaya',
    bio: 'Competitive coder and mechanical keyboard builder. Can recommend the best rawon in East Java. Let us game! ⌨️🎮',
    interests: ['coding', 'gaming', 'food', 'anime'],
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Stephanie', gender: 'woman', birthdate: '2001-10-05', location: 'Semarang', job: 'Law · Undip Semarang',
    bio: 'Coffee connoisseur and weekend runner 🏃‍♀️ Preparing for bar exam, need someone to pull me away from my textbooks for boba.',
    interests: ['coffee', 'travel', 'food', 'reading'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Rizky', gender: 'man', birthdate: '2001-08-01', location: 'Bogor', job: 'Food Technology · IPB Bogor',
    bio: 'Experimenting with artisanal cheese and cold-pressed coffee. Sunday morning runs at Kebun Raya Bogor 🌳🏃',
    interests: ['food', 'coffee', 'hiking', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Chelsea', gender: 'woman', birthdate: '2003-04-18', location: 'Jakarta Barat', job: 'Digital Marketing · Binus',
    bio: 'Thrifting at Pasar Senen, discovering underground Japanese rock bands, and hoarding scented candles 🕯️👗',
    interests: ['thrifting', 'music', 'art', 'food', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Satria', gender: 'man', birthdate: '2000-12-19', location: 'Semarang', job: 'Oceanography · Undip Semarang',
    bio: 'Scuba diver and drone photographer. Show me your secret beach spot or let us go chasing waves 🌊🚁',
    interests: ['surfing', 'photography', 'travel', 'hiking'],
    photos: [
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },

  // 31 - 40
  {
    name: 'Kimberly', gender: 'woman', birthdate: '2002-06-11', location: 'Surabaya', job: 'Medicine · Unair Surabaya',
    bio: 'Future surgeon who loves anime, matcha soft-serve, and spontaneous weekend road trips to Bromo 🌋🍦',
    interests: ['anime', 'matcha', 'travel', 'hiking', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Fakhri', gender: 'man', birthdate: '2001-01-25', location: 'Jatinangor', job: 'Psychology · Unpad Bandung',
    bio: 'Amateur mixologist & jazz pianist. Let us debate psychology theories or listen to Bill Evans over mocktails 🍸🎹',
    interests: ['music', 'coffee', 'reading', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Tiara', gender: 'woman', birthdate: '2003-07-29', location: 'Bandung', job: 'International Relations · Unpad',
    bio: 'Diplomacy enthusiast & Model UN winner. Loves high-altitude tea plantations in Pangalengan and acoustic gigs 🍃☕',
    interests: ['travel', 'hiking', 'coffee', 'music'],
    photos: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Daniel', gender: 'man', birthdate: '2000-09-17', location: 'Tangerang', job: 'Fintech · Prasmul BSD',
    bio: 'Bouldering at BSD Xtreme Park 🧗 Can cook great aglio olio. Looking for a workout partner or coffee buddy.',
    interests: ['bouldering', 'cooking', 'gym', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Nadine', gender: 'woman', birthdate: '2002-11-08', location: 'Bandung', job: 'Data Science · Telkom University',
    bio: 'Python scripts, spicy seblak, and indie pop on Spotify. Tell me your top comfort movie 🎬🌶️',
    interests: ['coding', 'music', 'food', 'film'],
    photos: [
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Gede', gender: 'man', birthdate: '2001-03-31', location: 'Denpasar', job: 'Agro-technology · Udayana Bali',
    bio: 'Organic farm researcher & weekend surfer in Canggu. Always looking for genuine conversations under the stars 🌴🏄‍♂️',
    interests: ['surfing', 'travel', 'yoga', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Amanda', gender: 'woman', birthdate: '2003-02-14', location: 'Yogyakarta', job: 'Economics · UGM Jogja',
    bio: 'Loves bakery hopping in Jogja, collecting vintage ceramics, and evening walks at UGM Boulevard 🥐🏺',
    interests: ['food', 'art', 'coffee', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Jovian', gender: 'man', birthdate: '2002-04-09', location: 'Jakarta Barat', job: 'Animation / DKV · Binus Anggrek',
    bio: '3D modeling, drawing comic panels, and building Gundam. Let us go to Comic Con or hunt for street ramen 🍜🎨',
    interests: ['anime', 'art', 'gaming', 'food', 'design'],
    photos: [
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Gisella', gender: 'woman', birthdate: '2001-08-27', location: 'Bandung', job: 'Fine Arts (FSRD) · ITB Bandung',
    bio: 'Oil painter with paint permanently on my jeans. Exhibition hopping in Braga & cold brew at Kopi Toko Djawa ☕🎨',
    interests: ['art', 'coffee', 'design', 'thrifting', 'music'],
    photos: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Rian', gender: 'man', birthdate: '2000-11-20', location: 'Jakarta Pusat', job: 'Theater & Acting · IKJ Jakarta',
    bio: 'Stage actor and voiceover artist. Can imitate 20 different accents. Let us see a live theater show or catch live jazz 🎭🎺',
    interests: ['art', 'music', 'film', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },

  // 41 - 50
  {
    name: 'Bella', gender: 'woman', birthdate: '2002-10-02', location: 'Malang', job: 'Sociology · UB Malang',
    bio: 'Coffee lover, thrift shop hunter, and passionate community organizer. Down for early morning drives up Mount Bromo 🌅',
    interests: ['travel', 'hiking', 'coffee', 'thrifting'],
    photos: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Fikri', gender: 'man', birthdate: '2001-06-30', location: 'Malang', job: 'Tourism & Hospitality · UB Malang',
    bio: 'Certified barista & mountain guide. I will take you to the best hidden waterfalls in East Java 🏕️☕',
    interests: ['hiking', 'coffee', 'travel', 'photography'],
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Natasha', gender: 'woman', birthdate: '2003-05-19', location: 'Bandung', job: 'Astronomy · ITB Bandung',
    bio: 'Bosscha Observatory intern 🔭 Looking at galaxies far away. Let us go stargazing or talk about space over hot matcha.',
    interests: ['matcha', 'photography', 'reading', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Michael', gender: 'man', birthdate: '2001-12-05', location: 'Tangerang', job: 'Hospitality Management · UPH Karawaci',
    bio: 'Pastry chef in training. Can make French macarons, soufflés, and matcha crêpes. Taste testers wanted! 🥐🍰',
    interests: ['cooking', 'food', 'coffee', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Nicole', gender: 'woman', birthdate: '2002-09-21', location: 'Tangerang', job: 'International Law · UPH Karawaci',
    bio: 'Moot court competitor. Loves rooftop city views, sushi dates, and classical violin 🍣🎻',
    interests: ['food', 'music', 'travel', 'reading'],
    photos: [
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Bagus', gender: 'man', birthdate: '2000-08-16', location: 'Yogyakarta', job: 'Veterinary · UGM Jogja',
    bio: 'Golden retriever energy. Caring for horses, dogs, and wildlife. Looking for someone who loves animals as much as I do 🐕🐴',
    interests: ['dogs', 'hiking', 'travel', 'camping'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Sarah', gender: 'woman', birthdate: '2003-03-03', location: 'Surabaya', job: 'Law · Unair Surabaya',
    bio: 'Future corporate lawyer with an obsession for iced chai and true crime documentaries. Let us swap Netflix recs ☕🔎',
    interests: ['coffee', 'reading', 'film', 'food'],
    photos: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Raihan', gender: 'man', birthdate: '2001-04-14', location: 'Depok', job: 'Industrial Eng · UI Depok',
    bio: 'Formula student car engineer. Building aerodynamic wings by day, exploring Senopati coffee shops by night 🏎️☕',
    interests: ['coffee', 'coding', 'gaming', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Putri', gender: 'woman', birthdate: '2002-07-04', location: 'Yogyakarta', job: 'Ethnomusicology · ISI Jogja',
    bio: 'Gamelan player and world music researcher 🎶 Let us sit in a quiet Jogja warung and talk about cultural history.',
    interests: ['music', 'art', 'travel', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Ardi', gender: 'man', birthdate: '2002-11-22', location: 'Bandung', job: 'Digital Media · Telkom University',
    bio: 'Motion graphics creator & electronic music producer. Need someone to test my new DJ set on 🎧🎛️',
    interests: ['music', 'design', 'coding', 'gaming'],
    photos: [
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },

  // 51 - 60
  {
    name: 'Rachel', gender: 'woman', birthdate: '2003-08-12', location: 'Tangerang', job: 'Branding & Design · Prasmul BSD',
    bio: 'Creative director for campus magazine. Loves matcha lattes, Pinterest boards, and discovering indie fashion pop-ups 👗🎨',
    interests: ['matcha', 'design', 'thrifting', 'art'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Dion', gender: 'man', birthdate: '2001-10-18', location: 'Bogor', job: 'Food Science · IPB Bogor',
    bio: 'Specialty coffee brewer & trail runner. Can pull the smoothest espresso shot you have ever tasted ☕⛰️',
    interests: ['coffee', 'hiking', 'food', 'travel'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Sabrina', gender: 'woman', birthdate: '2002-05-15', location: 'Depok', job: 'Economics · UI Depok',
    bio: 'Stock market nerd & tennis lover 🎾 Down for study sessions at Starbucks Margonda or evening sunset jogs.',
    interests: ['coffee', 'travel', 'food', 'gym'],
    photos: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Jonathan L', gender: 'man', birthdate: '2000-07-23', location: 'Jakarta Barat', job: 'Game Development · Binus',
    bio: 'Unity engine developer & pixel artist. Let us play Overcooked or explore Japan Town in Melawai 🎮🍜',
    interests: ['gaming', 'anime', 'coding', 'art'],
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Annisa', gender: 'woman', birthdate: '2003-01-08', location: 'Yogyakarta', job: 'IR & Diplomatic Studies · UGM',
    bio: 'Coffee, Model UN conferences, and weekend trips to Gunungkidul beaches. Tell me about your dream travel destination ✈️🏝️',
    interests: ['travel', 'coffee', 'reading', 'photography'],
    photos: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Arya', gender: 'man', birthdate: '2001-08-20', location: 'Bandung', job: 'Mechatronics · ITB Bandung',
    bio: 'Drones, 3D printers, and bass guitar in a garage band. Always looking for new café spots in Dago 🎸☕',
    interests: ['music', 'coding', 'coffee', 'gaming'],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Tasya K', gender: 'woman', birthdate: '2002-12-18', location: 'Jakarta Selatan', job: 'Biomedical · UI Salemba',
    bio: 'Researching genetics and running 5k every Saturday morning. Let us get acai bowls and compare Spotify wrapped 🍓🏃‍♀️',
    interests: ['gym', 'food', 'travel', 'reading'],
    photos: [
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Rio', gender: 'man', birthdate: '2002-03-12', location: 'Depok', job: 'Mechanical Eng · UI Depok',
    bio: 'Karting, car meets, and late night highway drives. Can fix your car or recommend the best Mie Aceh in town 🏎️🍜',
    interests: ['food', 'travel', 'gaming', 'coffee'],
    photos: [
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: false
  },
  {
    name: 'Nayla', gender: 'woman', birthdate: '2003-06-27', location: 'Bandung', job: 'Fashion Design · Maranatha',
    bio: 'Sewing my own clothes, finding vintage Levi jackets, and sipping dirty matcha. Let us go museum hopping 🎨👗',
    interests: ['thrifting', 'design', 'matcha', 'art'],
    photos: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  },
  {
    name: 'Ilham', gender: 'man', birthdate: '2001-09-09', location: 'Surabaya', job: 'Civil Eng · ITS Surabaya',
    bio: 'Bridge builder & marathon runner. Tell me your proudest accomplishment and let us celebrate with es teler 🍧🏃',
    interests: ['gym', 'food', 'travel', 'hiking'],
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80'
    ],
    likedMe: true
  }
];

const insertUser = db.prepare(`
  INSERT INTO users (email, password_hash, name, birthdate, gender, interested_in, bio, job, location)
  VALUES (?, ?, ?, ?, ?, 'everyone', ?, ?, ?)
`);
const insertPhoto = db.prepare('INSERT INTO photos (user_id, filename, position) VALUES (?, ?, ?)');
const insertInterest = db.prepare('INSERT OR IGNORE INTO interests (name) VALUES (?)');
const findInterest = db.prepare('SELECT id FROM interests WHERE name = ?');
const linkInterest = db.prepare('INSERT OR IGNORE INTO user_interests (user_id, interest_id) VALUES (?, ?)');
const insertSwipe = db.prepare('INSERT OR REPLACE INTO swipes (swiper_id, swipee_id, liked) VALUES (?, ?, 1)');

const populate = tx(() => {
  // Find demo user
  const demo = db.prepare("SELECT id FROM users WHERE email = 'demo@kampus.test'").get();
  const demoId = demo ? demo.id : 1;

  let added = 0;
  for (const p of PROFILES) {
    const email = `${p.name.toLowerCase().replace(/[^a-z]/g, '')}_${p.birthdate.slice(0, 4)}@kampus.test`;
    
    // Check if user already exists by email
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    let userId;
    if (existing) {
      userId = existing.id;
    } else {
      userId = Number(insertUser.run(email, PASSWORD_HASH, p.name, p.birthdate, p.gender, p.bio, p.job, p.location).lastInsertRowid);
      added++;

      (p.photos || []).forEach((url, idx) => {
        insertPhoto.run(userId, url, idx);
      });

      for (const name of p.interests) {
        insertInterest.run(name);
        const row = findInterest.get(name);
        if (row) linkInterest.run(userId, row.id);
      }
    }

    // If candidate likes demo user, insert swipe
    if (p.likedMe && demoId && userId !== demoId) {
      insertSwipe.run(userId, demoId);
    }
  }

  // Clear demo user's swipes so the deck is fully unlocked with all 60+ candidates!
  const resetSwipes = db.prepare('DELETE FROM swipes WHERE swiper_id = ?').run(demoId);
  console.log(`Reset ${resetSwipes.changes} previous swipes for demo user ${demoId}.`);

  return added;
});

const totalAdded = populate();
const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
console.log(`Success! Added ${totalAdded} new profiles. Database now has ${totalUsers} active campus candidates!`);
