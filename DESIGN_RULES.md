# Simple Music Design Rules & Guidelines

Dokumen ini merupakan aturan baku sistem desain (*Design System Rules*) untuk seluruh pengembangan antarmuka aplikasi **Simple Music** (Desktop & Mobile Android). Seluruh komponen antarmuka, tata letak, dan fitur baru wajib mematuhi panduan ini secara konsisten.

---

## 1. Prinsip Utama Desain

1. **Ultra-Minimalis Tanpa Stroke / Outline**:
   - Dilarang keras menggunakan border stroke, garis tepi, atau outline tajam (`border`, `border-white/...`, `outline`) pada kartu, kontainer, panel modul, maupun tombol.
   - Pemisah antar elemen dan hierarki kedalaman visual diwujudkan melalui **kontras warna latar belakang bertingkat (*tonal surface layering*)**, bukan menggunakan garis tepi.
2. **Dominasi Monokrom Sejati**:
   - Seluruh tema berfokus pada monokrom murni: hitam pekat, arang (*charcoal*), abu-abu netral, dan putih solid.
   - Tidak ada elemen dengan warna-warni mencolok, gradasi pelangi, atau aksen neon yang merusak ketenangan visual.
3. **Tanpa Pil Status (Gunakan Ikon Minimalis)**:
   - Dilarang menggunakan pil status kapsul besar (misalnya badge bertuliskan "Online", "Connected", atau "Aktif" di dalam kotak pil berkapsul).
   - Status disajikan secara elegan menggunakan **ikon minimalis atau titik mikro (*dot indicator*)**:
     - Status terhubung: Ikon perangkat / sinyal bersih atau titik mikro tanpa pembungkus pil.
     - Status unduhan: Ikon centang bersih (*checkmark*).
     - Status sinkronisasi: Ikon mikro yang menyatu alami dengan tata letak.
4. **Presisi 1:1 Mengikuti Acuan Figma**:
   - Proporsi tata letak, spasi, rasio tombol, dan jarak bantalan (*padding*) mengikuti komposisi acuan Figma komunitas.
5. **Zero Emojis**:
   - Dilarang keras menempatkan karakter emoji apapun pada antarmuka pengguna, label tombol, notifikasi, teks lirik, pesan konfirmasi, maupun komentar kode.
6. **Zero Kata Terlarang**:
   - Dilarang menyertakan kata "lossless" dalam teks antarmuka maupun kode.
   - Dilarang menyebut nama merek dagang produsen perangkat keras ("apple").
   - Nama resmi aplikasi adalah **Simple Music**.

---

## 2. Palet Warna Monokrom & Tonal Layering

Hierarki visual dibentuk oleh tingkatan kegelapan permukaan (*surface depth*), bukan oleh garis pembatas:

| Tingkatan Permukaan | Kode Warna | Penggunaan Utama |
| :--- | :--- | :--- |
| **Latar Belakang Dasar (Base)** | `#000000` | Layar utama, latar pemutar penuh, OLED black murni. |
| **Permukaan Kartu (Surface 1)** | `#121214` | Panel modul, daftar baris lagu, latar belakang modal. |
| **Permukaan Terangkat (Surface 2)** | `#161618` - `#1C1C1E` | Input field, tombol kendali terangkat, drawer. |
| **Permukaan Interaktif (Surface 3)** | `#242428` | State hover / active pada desktop dan mobile. |
| **Teks Utama (Primary Text)** | `#FFFFFF` | Judul lagu, header, baris lirik aktif, teks tombol primer. |
| **Teks Sekunder (Secondary Text)**| `#8E8E93` / `#A1A1AA` | Nama artis, album, durasi, baris lirik non-aktif. |
| **Teks Tersier / Redup** | `#52525B` | Placeholder input, pembatas teks halus. |

> **Aturan Penting**: Jangan pernah menambahkan kelas `border border-white/10` atau sejenisnya pada kartu atau wadah. Gunakan perubahan kontras latar belakang (misal dari `#000000` ke `#161618`) untuk membedakan kontainer.

---

## 3. Komponen Liquid Glass & Tindakan (Buttons & Pills)

1. **Wadah Pemutar & Bilah Navigasi**:
   - Menggunakan efek kaca buram cair murni: `backdrop-blur-xl bg-black/60` atau `bg-neutral-900/80`.
   - Tanpa garis pembatas tepi (*no border stroke*).
2. **Tombol Tindakan (Action Controls)**:
   - Tombol utama pemutar (Play/Pause, Next, Prev): Berbentuk lingkaran atau pil bulat penuh (`rounded-full`) dengan latar belakang padat atau kaca halus transparan tanpa garis tepi.
   - State interaktif pada mobile wajib menyertakan getaran haptik mikro:
     - Ketukan tombol biasa: `navigator.vibrate(8)`.
     - Konfirmasi / tindakan sukses: `navigator.vibrate(15)`.
     - Animasi respons sentuh: `active:scale-95 transition-transform duration-150`.

---

## 4. Tipografi & Representasi Data

1. **Keluarga Font**:
   - Font sans-serif bersih bertipe geometris humanis (`SF Pro Display`, `SF Pro Text`, dengan fallback `Inter` atau `Sora`).
2. **Hierarki Teks**:
   - **Judul Lagu (Now Playing)**: 20px - 22px Bold, perataan kiri, teks putih solid.
   - **Nama Artis / Album**: 16px - 18px Medium, teks abu-abu terang `#8E8E93`.
   - **Item Daftar Lagu**: 14px - 15px Semibold untuk judul, 11px - 12px Regular untuk artis.
   - **Waktu & Durasi**: 12px font mono/tabular figures (`font-variant-numeric: tabular-nums`).
3. **Format Waktu Pemutaran**:
   - Waktu berjalan di sisi kiri: `[m:ss]`.
   - Waktu tersisa di sisi kanan wajib berformat minus: `-[m:ss]`.

---

## 5. Indikator Status & Ikonografi

1. **Larangan Kapsul Pil Status**:
   - Jangan membuat elemen berbentuk pil oval bertuliskan teks status seperti `[Online]` atau `[Offline]`.
2. **Penyajian Status Berbasis Ikon**:
   - Status koneksi laptop: Ikon laptop/wifi mikro dengan titik status berukuran 6px (tanpa pil latar belakang).
   - Status unduhan: Ikon centang bersih (*checkmark*) langsung di tombol lingkaran tanpa teks status tambahan.
   - Status sinkronisasi: Ikon berputar mikro tanpa bingkai kartu tebal.

---

## 6. Standar Desain untuk Fitur Lirik Tersinkronisasi

Sesuai dengan pedoman di atas, modul lirik wajib mengikuti aturan berikut:

1. **Tanpa Kartu Bergaris Tepi**:
   - Wadah lirik mengalir langsung di atas latar belakang hitam atau pendaran radial lembut sampul lagu, tanpa kotak kartu ber-stroke.
2. **Tipografi Kinetik Bersih**:
   - **Baris Lirik Aktif**: Teks berukuran 20px - 22px, font tebal (*bold*), warna putih berkilau `#FFFFFF`, dengan pendaran halus tanpa garis kotak pemisah.
   - **Baris Lirik Non-Aktif**: Teks berukuran 16px, font reguler, warna abu-abu redup `#52525B` hingga `#71717A` (opasitas 40%), tanpa outline.
3. **Navigasi & Interaksi**:
   - Auto-scroll bergerak halus berpegas (*fluid spring scroll*) memusatkan baris aktif pada sepertiga atas layar.
   - Mengetuk baris lirik langsung melompatkan posisi lagu dengan getaran haptik mikro 10ms.
   - Tombol lirik di pemutar menggunakan ikon minimalis teks lirik (tanpa pil teks).
