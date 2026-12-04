const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'auraaudio_super_secret_jwt_key_2026';

// Enable CORS for all clients (Mobile, Desktop, Web)
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Persistent JSON Database Storage
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading DB file:', e);
  }
  return { users: [], playlists: {}, favorites: {}, history: {} };
}

function saveDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('Error writing DB file:', e);
  }
}

// Auth Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Token otentikasi tidak ditemukan.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Sesi kedaluwarsa atau token tidak valid.' });
    }
    req.userId = decoded.userId;
    next();
  });
}

// --- Endpoints ---

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'AuraAudio 24/7 Cloud Sync Server',
    version: '1.0.0',
    platform: 'Glitch Cloud',
    timestamp: new Date().toISOString(),
  });
});

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Password minimal 4 karakter.' });
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    if (!cleanEmail && !cleanName) {
      return res.status(400).json({ error: 'Nama dan email/username wajib diisi.' });
    }

    const db = loadDB();
    const existing = db.users.find(
      (u) =>
        (cleanEmail && u.email?.toLowerCase() === cleanEmail) ||
        (cleanName && u.name?.toLowerCase() === cleanName.toLowerCase())
    );

    if (existing) {
      return res.status(409).json({ error: 'Akun dengan email/username ini sudah terdaftar.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = 'usr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

    const newUser = {
      id: userId,
      email: cleanEmail || `${cleanName.toLowerCase()}@aura.local`,
      name: cleanName || cleanEmail.split('@')[0],
      password: hashedPassword,
      avatarUrl: '',
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    saveDB(db);

    const token = jwt.sign({ userId: newUser.id, email: newUser.email }, JWT_SECRET, {
      expiresIn: '365d',
    });

    const { password: _, ...userProfile } = newUser;
    return res.status(201).json({ token, user: userProfile });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Gagal memproses pendaftaran.' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email/username dan password wajib diisi.' });
    }

    const identifier = email.trim().toLowerCase();
    const db = loadDB();

    const user = db.users.find(
      (u) =>
        u.email?.toLowerCase() === identifier ||
        u.name?.toLowerCase() === identifier
    );

    if (!user) {
      return res.status(401).json({ error: 'Akun tidak ditemukan. Silakan daftar dulu.' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Password salah.' });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: '365d',
    });

    const { password: _, ...userProfile } = user;
    return res.json({ token, user: userProfile });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Gagal memproses login.' });
  }
});

// Get All Data (Playlists, Favorites, History)
app.get('/api/sync/all', authenticateToken, (req, res) => {
  const db = loadDB();
  const userPlaylists = db.playlists[req.userId] || [];
  const userFavorites = db.favorites[req.userId] || [];
  const userHistory = db.history[req.userId] || [];

  return res.json({
    playlists: userPlaylists,
    favorites: userFavorites,
    history: userHistory,
  });
});

// Save / Sync Playlists
app.post('/api/sync/playlists', authenticateToken, (req, res) => {
  const { playlists } = req.body;
  if (!Array.isArray(playlists)) {
    return res.status(400).json({ error: 'Format data playlist harus berupa array.' });
  }

  const db = loadDB();
  db.playlists[req.userId] = playlists;
  saveDB(db);

  return res.json({
    success: true,
    count: playlists.length,
    message: `${playlists.length} playlist berhasil disinkronisasi ke cloud.`,
  });
});

// Save / Add Favorite
app.post('/api/sync/favorites', authenticateToken, (req, res) => {
  const { track } = req.body;
  if (!track || !track.id) {
    return res.status(400).json({ error: 'Data track tidak valid.' });
  }

  const db = loadDB();
  if (!Array.isArray(db.favorites[req.userId])) {
    db.favorites[req.userId] = [];
  }

  const list = db.favorites[req.userId];
  const idx = list.findIndex((t) => t.id === track.id);
  if (idx === -1) {
    list.unshift(track);
  }
  saveDB(db);

  return res.json({ success: true, count: list.length });
});

// Get Favorites
app.get('/api/sync/favorites', authenticateToken, (req, res) => {
  const db = loadDB();
  return res.json({ favorites: db.favorites[req.userId] || [] });
});

// Home Dashboard HTML
app.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AuraAudio Cloud Sync Server</title>
  <style>
    body { background-color: #0b0b0d; color: #f4f4f0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .card { background: #161619; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 32px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .logo { width: 64px; height: 64px; border-radius: 18px; background: linear-gradient(135deg, #FA2D48, #FF375F); color: white; display: flex; align-items: center; justify-content: center; font-size: 32px; margin: 0 auto 20px; box-shadow: 0 10px 25px rgba(250,45,72,0.4); }
    h1 { font-size: 22px; margin: 0 0 8px; font-weight: 700; }
    .status { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; background: rgba(52, 199, 89, 0.15); color: #34C759; border-radius: 20px; font-size: 13px; font-weight: 600; margin-bottom: 20px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #34C759; }
    p { font-size: 13px; color: #8d8d93; line-height: 1.5; margin: 0 0 20px; }
    .url-box { background: #000; border: 1px solid #2a2a30; border-radius: 10px; padding: 12px; font-family: monospace; font-size: 13px; color: #fff; word-break: break-all; }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">♫</div>
    <h1>AuraAudio Cloud Sync</h1>
    <div class="status"><div class="dot"></div> Server Online 24 Jam</div>
    <p>Server cloud ini siap menyinkronkan playlist dan akun AuraAudio antara Laptop Desktop dan HP Android.</p>
    <div class="url-box">Status: Ready & Listening on Port ${PORT}</div>
  </div>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log(`[AuraAudio Cloud Sync] Server running on port ${PORT}`);
});
