# Simple Music

Aplikasi pemutar musik desktop, mobile pendamping, dan server sinkronisasi dengan fokus pada kualitas audio tinggi, pemrosesan suara presisi, tampilan monokrom minimalis, dan pemutaran offline maupun streaming.

---

## Struktur Proyek

```text
.
├── src/                # Antarmuka React + TypeScript (Desktop Renderer)
├── electron/           # Main process Electron, stream proxy server, download manager
├── mobile/             # Aplikasi mobile pendamping (React + Capacitor Android/iOS)
├── server/             # Backend sinkronisasi & API opsional (Express + Prisma SQLite)
├── public/             # Aset statis & ikon aplikasi
├── build/              # Ikon packaging Windows/Electron
├── bin/                # Utilitas CLI streaming (yt-dlp)
└── test/               # Berkas sampel playlist (M3U & CSV)
```

---

## Fitur Utama

1. **Streaming & Pemrosesan Audio Desktop**
   - Pemilih stream HTTPS langsung beresolusi tinggi (Opus 48 kHz atau fallback AAC M4A) dengan prioritas audio studio (*Topic*).
   - Mesin Web Audio DSP: pilihan profil akustik (**Pure Direct**, **Studio Clarity**, **Wide Stage**), **8-Band Equalizer Parametrik** (`60Hz` – `14kHz`), serta **Anti-Clipping Safety Limiter**.
   - Transisi **Crossfade** dual-deck (`0` – `12` detik) dan pemutaran offline lokal tanpa buffering.

2. **Lirik Tersinkronisasi & Romanisasi Multi-Bahasa**
   - Dukungan lirik tersinkronisasi multi-sumber dengan animasi scroll `requestAnimationFrame` halus.
   - Romanisasi otomatis untuk lirik non-Latin (Jepang Hiragana/Katakana/Kanji, Korea Hangul, Sirilik, Yunani) dengan mode **Subtitel** maupun **Teks Latin Penuh**.

3. **Manajemen Koleksi & Playlist Hibrida**
   - Menggabungkan lagu unduhan offline dan lagu streaming dalam satu playlist kustom yang sama.
   - Impor playlist dari format **M3U / M3U8**, **CSV**, tautan YouTube, serta integrasi pustaka YouTube Music & Spotify.
   - Dukungan unduhan individual maupun batch dengan indikator progres melingkar.

4. **Sinkronisasi Lintas Perangkat (`mobile/` & `server/`)**
   - Transfer daftar putar ke perangkat mobile melalui kode QR jaringan lokal.

---

## Persyaratan & Instalasi

- Node.js `>= 20` dan npm
- Untuk packaging Android (`mobile/`): Android Studio / JDK 17+

```bash
# Install dependensi desktop
npm install

# Install dependensi mobile (opsional)
npm --prefix mobile install

# Install dependensi server (opsional)
npm --prefix server install
```

---

## Perintah Pengembangan & Build

### Aplikasi Desktop (Electron + React)

```bash
# Jalankan frontend Vite (development)
npm run dev

# Build TypeScript + Vite (renderer, electron main, dan preload)
npm run build

# Jalankan aplikasi Electron dari hasil build
npm start
```

### Packaging Rilis Windows (`release/`)

```bash
# Bangun installer NSIS (.exe) dan portable (.exe) di folder release/
npm run dist

# Bangun versi portable saja
npm run dist:portable

# Bangun direktori unpacked cepat untuk pengujian lokal (release/win-unpacked)
npm run dist:fast
```

### Subproyek Mobile & Server

```bash
# Build aplikasi web mobile & sinkronisasi ke Capacitor Android
npm run mobile:build

# Build backend server
npm run server:build
```

---

## Pintasan Keyboard Desktop

| Tombol | Aksi |
| :--- | :--- |
| `Space` | Putar / Jeda |
| `ArrowRight` | Maju 5 detik |
| `ArrowLeft` | Mundur 5 detik |
| `ArrowUp` | Tambah Volume (+5%) |
| `ArrowDown` | Kurangi Volume (-5%) |
| `M` | Bisukan / Bunyikan Suara |
| `E` | Buka / Tutup Panel 8-Band Equalizer |

---

## Lisensi

ISC
