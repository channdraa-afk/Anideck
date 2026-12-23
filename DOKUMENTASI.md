# 🎬 SUB-KITAB OPERASIONAL & LEDGER KOLEKSI ANIME: ANIDECK

> *"Markas terpadu aplikasi monitor tontonan anime, pelacak menit terakhir MPV, dan buku induk riwayat tontonan Chandra (@channdraa-afk)."*

---

## 🛠️ PILAR 1: HOW-TO SETUP & ARSITEKTUR SISTEM

### 1.1. Identitas & Lokasi Proyek
- **Nama Proyek**: **Anideck** (*Tactile Anime Watchlist & MPV Resume Cockpit*)
- **Lokasi Proyek**: `c:\My Project\Anideck`
- **Lokasi Gudang Video `.mkv`**: `c:\My Project\Anideck\anime\` (Dikecualikan secara ketat di `.gitignore` agar file video bergiga-giga tidak pernah masuk ke Git).
- **Shortcut Desktop**: `Anideck.lnk` di Desktop Windows (menjalankan [`launch.vbs`](file:///c:/My%20Project/Anideck/launch.vbs) dalam mode *Standalone App Window* `--app=http://localhost:5177`).

### 1.2. Perintah Operasional
```powershell
# Instalasi dependensi
npm install

# Menjalankan server lokal Anideck (Port 5177)
npm run dev

# Menjalankan tes assert parser & path guard (0 dependency)
npm test

# Verifikasi TypeScript & Build Produksi
npm run build
```

### 1.3. Standar Direktori & SOP Koleksi Video Lokal
1. **Prinsip Nama Kanonikal**: Pencatatan di dalam Anideck menggunakan nama asli/kanonikal anime (contoh: **`86 - EIGHTY SIX`**), dengan daftar nama alias tersimpan untuk deteksi anti-duplikat.
2. **Organisasi Multi-Season & Split-Cour**: Setiap anime ditaruh di `c:\My Project\Anideck\anime\<nama-anime>\` (bisa memiliki subfolder `Part 1`, `Part 2`, dst.).
3. **Pemutar Utama**: **MPV Media Player** (`C:\Users\chand\AppData\Local\Microsoft\WinGet\Packages\mpv-player.mpv-CI.MSVC_Microsoft.Winget.Source_8wekyb3d8bbwe\mpv.exe`).

---

## 📦 PILAR 2: STACK & DEPENDENCIES

- **Frontend Core**: React 19 + TypeScript + Vite 6
- **Styling & Estetika**: Tailwind CSS v3, Google Font **Nunito**, **Anideck Naked Cinema Palette** (`#141414` matte obsidian canvas, `#181818` elevated modal/dock surface, `#F2F2F2` crisp paper ink, `#9E9E9E` muted ash, `#FFFFFF` primary Play CTA, `#E50914` hairline accent terbatas pada progress bar `2px`, active tab underline, dot `LIVE` MPV & active episode marker), beserta **Compositor-Only Motion System** (`billboard-settle`, `hero-rise`, `card-wave backwards`, `dock-pop`, floating poster hover, dan `prefers-reduced-motion`).
- **Local Systems Bridge (`server/anideckApi.ts` & `server/episodeParser.ts`)**:
  - `node:fs` & `node:path`: Pemindai otomatis berkas `.mkv` beserta *Natural Float Episode Parser* (`18` ➔ `18.5` ➔ `19`), filter bonus creditless (`NCOP`/`NCED`), guard keamanan `isInsideDir`, dan penulisan state atomik (`.tmp` + `rename`).
  - `node:child_process` & `node:net`: Peluncur `mpv.exe` (deteksi dinamis `LOCALAPPDATA` / `PATH`, pemisah argumen `'--'`), reuse jendela MPV aktif via IPC `loadfile`, serta pembacaan status live (`time-pos`, `duration`, `pause`).
  - **Metadata & Poster Dual-Provider**: **AniList GraphQL** (primary, ~500ms) dengan fallback **Jikan v4** via endpoint `/api/search-anime` + cache `.jpg` lokal offline.
- **Zero-Bloat Sync Architecture**: Murni berbasis sinkronisasi folder lokal `anime/` & Watchlist pilihan pengguna (0% database statis yang membebani memori).

---

## 📍 PILAR 3: STATE TRACKER & ANIME WATCHLIST LEDGER

### 3.1. Catatan Rekayasa (ADR-Lite)
- [x] Peleburan `Anime Sanctuary` & `Tactilab` Menjadi **Anideck** (28 September 2026):
  - **Problem**: Menonton berkas `.mkv` lokal di MPV tidak memiliki pencatat otomatis untuk posisi episode & menit terakhir (`MM:SS`), serta riwayat anime yang sudah tamat rawan hilang jika berkas `.mkv` dihapus.
  - **Solution / State**: Dibangun aplikasi desktop-web lokal **Anideck** di `c:\My Project\Anideck` dengan folder video terintegrasi di `c:\My Project\Anideck\anime\` (terlindungi `.gitignore`), pelacak detik real-time via MPV Named Pipe IPC, memori riwayat permanen (`anideck-state.json` + sinkronisasi Markdown otomatis), pencarian Jikan MyAnimeList berfitur *Anti-Duplicate Guard*, dan shortcut Desktop `Anideck.lnk`.
- [x] Optimasi Peluncur Firefox & Eliminasi Lag Klik 0ms (28 September 2026):
  - **Problem**: Membuka via Microsoft Edge `--app` terasa berat (*lag*), ditambah `fs.statSync` berulang ke 26 berkas `.mkv` serta penulisan sinkron ke `DOKUMENTASI.md` yang memicu Vite HMR reload setiap kali tombol diklik.
  - **Solution / State**: Target [`launch.vbs`](file:///c:/My%20Project/Anideck/launch.vbs) dialihkan ke `C:\Program Files\Mozilla Firefox\firefox.exe`. Ditambahkan *In-Memory MKV Scan Cache*, *debounced async disk write*, pengecualian `DOKUMENTASI.md` dari `server.watch.ignored`, serta penghentian polling `/api/mpv-status` saat MPV tidak aktif.
- [x] **Anti-Typo Poster Rematcher** & **Siklus Anime Belum Di-download (Tracker Mode + Smart Fuzzy Folder Linker)** (28 September 2026):
  - **Problem**: Nama folder yang typo berisiko mengunduh poster MAL yang salah tanpa tombol koreksi, serta anime yang ditambahkan sebelum di-download belum memiliki tombol penyiap folder lokal dan rawan melahirkan kartu duplikat saat foldernya dibuat belakangan.
  - **Solution / State**: Ditambahkan *Live Debounced Search* di modal tambah anime, tombol **`Change Poster`** (`forceOverwritePoster`) di halaman detail untuk menimpa file `.jpg` lokal kapan saja, tombol **`Prepare Folder in anime/`** (`/api/prepare-folder`) + **`+1 Episode`** untuk anime tanpa file `.mkv`, serta *Smart Fuzzy Folder Linker* (`isFolderMatchingAnime`) yang otomatis menyatukan folder `.mkv` baru dengan entri *Rencana Tonton* yang sudah ada.
- [x] **Overhaul 9 Fitur Fungsional (Steam-Style `.mkv` Storage Cleaner + Watched Archive)** (28 September 2026):
  - **Problem**: Penghapusan file video `.mkv` setelah selesai menonton belum memiliki fitur terdedikasi yang menjamin poster lokal dan riwayat di tab *Watched* tetap utuh.
  - **Solution / State**: Ditambahkan 9 fitur fungsional lokal termasuk `POST /api/delete-videos` (*Storage Cleaner*: hapus `.mkv` seri atau per episode demi melegakan SSD tanpa pernah menghapus `anime/.posters/<id>.jpg` & riwayat di *Watched*), *Live MPV IPC Remote* (`Pause`, `Skip OP +85s`, `-10s`), *Scene Timestamp Bookmarks*, *Smart Auto-Advance Next Episode*, *Collector Watch-Time & Disk Analytics*, *Surprise Me*, *Multi-Facet Filter & Sort*, *Dual Grid/Table View*, dan *Portable JSON Backup/Restore*.
- [x] **Kyoto Matcha & Warm Charcoal Palette (`#181A18` · `#242724` · `#8FA882` · `#EEEAD7`), 0% Native Browser Controls, Custom Move-to-Watched Modal & Penghapusan 950-Anime Bloat** (28 September 2026):
  - **Problem**: Bundel 950 anime offline (`offlineCatalog.json`) membebani performa, memunculkan part anime terpisah (`Part 1`/`Part 2`), dan tidak dibutuhkan karena pengguna hanya ingin anime muncul saat di-sync; warna latar merah/marun bertabrakan dengan poster anime; selain itu masih tersisa kontrol browser kuno (`window.confirm` `localhost:5177`, `<select>`, `<input type="range">`, `<input type="checkbox">`).
  - **Solution / State**: `offlineCatalog.json` & rak rekomendasi dihapus total (ukuran bundel JS turun 56% dari ~705 KB ke ~310 KB), ditambah deduplikasi `Part 1`/`Part 2` dan penyatuan daftar episode lintas part. Palet dirombak ke **Kyoto Matcha & Warm Charcoal** (`#181A18` Warm Obsidian Charcoal canvas, `#242724` Studio Slate cards, `#8FA882` Kyoto Matcha Sage, `#EEEAD7` Warm Parchment Cream) dengan animasi **Spring & Staggered Wave**. Seluruh `window.confirm`, `<select>`, `<input type="range">`, dan `<input type="checkbox">` diganti 100% dengan komponen kustom, termasuk **Custom In-App Modal `Move to Watched (Keep Poster & History)`** saat tombol Hapus (`Trash2`) diklik.
- [x] **Deep Scan & Codebase Hygiene Audit** (28 September 2026):
  - **Problem**: Masih terdapat berkas *stub* mati (`src/lib/sound.ts`), 50 file poster yatim piatu (`mal_*.jpg` & `1-cowboy-bebop.jpg`) di `anime/.posters/`, endpoint mati `/api/cached-poster`, duplikasi interface TypeScript antara `vite.config.ts` dan `src/types/anime.ts`, 5 *unused icon imports* di `src/App.tsx`, potensi tabrakan `episodeLabel` lintas-part (`Part 1` vs `Part 2`), serta warna seleksi lama di `index.html`.
  - **Solution / State**: Seluruh berkas sampah dan endpoint mati dihapus, tipe data disatukan ke `./src/types/anime` (SSOT), disambiguasi otomatis `P1-01`/`P2-01` ditambahkan bila penomoran `Part 2` di-reset dari `01`, pembersihan otomatis file poster lokal ditambahkan pada `/api/delete-anime`, serta *thumb indicator* ditambahkan pada *Interactive Scrubber*.
- [x] **Resolusi Bug 3 Episode 01 & Next Episode Macet (NCOP/NCED Filtering & Wrapper Normalization)** (24 November 2026):
  - **Problem**: Rilis batch fansub (misal Kusonime Frieren) menyertakan video bonus creditless (`NCOP BD - 01.mkv`, `NCED BD - 01.mkv`) yang diakhiri `- 01`, memicu deteksi 3 buah "Episode 01". Akibatnya nama folder rilis yang panjang bocor ke label episode (`[Kusonime]Frieren&PabrikSusu...`), badge UI meluap menimpa nomor episode, dan `getSmartNextEpisode` tersangkut di video bonus sehingga gagal melompat ke Episode 02.
  - **Solution / State**: `parseEpisodeFromFilename` diperbarui dengan deteksi khusus token bonus (`NCOP`, `NCED`, `PV`, `CM`, dll.) yang diberi label bersih dan di-offset (`901+`), folder pembungkus fansub dinormalisasi sebagai `Main` (hanya `Part 1`, `Season 2` dll. yang diakui sebagai part), badge part diberi pembatas `max-w-[80px] truncate`, dan alur *Next Episode* difilter agar hanya melompat ke episode kanonikal utama.
- [x] **4-Batch Ponytail Audit, UI/UX Daily-Watching Overhaul & AniList Dual-Provider** (18 Desember 2026):
  - **Problem**: Audit menyeluruh menemukan bug regex (`NCOP BD - 02` selalu jatuh ke `01`, `One Piece 1080p` terbaca Ep `1080`), CSS cascade `animation-fill-mode: both` yang mematikan efek hover 3D kartu, penulisan state non-atomik, celah path traversal pada endpoint lokal, 2 jendela MPV yang memutus IPC saat ganti episode, tidak adanya "Play Next" di Detail & kartu Home, Hero/sort `Recent` yang statis, `api.jikan.moe` yang sering timeout (membuat Frieren tanpa poster), serta monolit `src/App.tsx` (2.705 baris) & `vite.config.ts` (957 baris).
  - **Solution / State**: Backend diekstrak ke `server/episodeParser.ts` + `server/anideckApi.ts` dengan atomic state write (`.tmp` + `rename` + corrupt backup), path guard `isInsideDir`, single-window MPV IPC reuse, metadata dual-provider **AniList GraphQL (primary) + Jikan fallback** (`/api/search-anime`), serta 15 assert tests (`npm test`). Frontend dipecah ke `LibraryView`, `DetailView`, `Modals`, dan `src/lib/format.ts` dengan hover 3D aktif kembali (`backwards`), layout Detail rata tanpa *nested cards*, kartu episode clickable penuh + rak *Extras & Bonus* terpisah, pointer drag-scrubber + preview `MM:SS`, `lastWatchedAt` untuk Hero & sort `Recent`, serta Live MPV Remote Pill + keyboard shortcuts (`Space`, `←/→`, `Shift+→`, `Esc`).
- [x] **Reset MPV Watch-Later Lock & Anideck Naked Cinema Redesign** (22 Desember 2026):
  - **Problem**: Shortcut MPV yang tidak sengaja tertekan tersimpan permanen di `.watch_later/` (`panscan=1.0`, `sub-pos=103`, `sub-scale=0.7` pada Frieren Ep 37) karena `--save-position-on-quit` menyimpan seluruh properti default. Secara visual, UI masih penuh bingkai kartu, kotak tab, dan tombol 3D tebal.
  - **Solution / State**: Seluruh 12 file `.watch_later/` lama dibersihkan (histori `anideck-state.json` tetap utuh) dan flag `--watch-later-options=start` ditambahkan di `server/anideckApi.ts` agar hanya timestamp yang disimpan. UI dirombak ke **Anideck Naked Cinema** (`#141414` + putih CTA + aksen garis `#E50914` tipis) lengkap dengan **4 ciri khas Anideck**: ambient blur poster lighting, **Episode Marathon Strip (`01`–`38`)**, **Naked Collector Telemetry** satu baris, dan **Floating Live MPV Cinema Dock** di tengah bawah — didukung animasi *compositor-only* (`transform` & `opacity`) dan transparent-to-solid header saat scroll.
- [x] **IntroSplash Cinema Logo Reveal, Ambient Breathing Glow & Poster Slipcase Sheen** (22 Desember 2026):
  - **Problem**: Saat aplikasi dibuka, layar langsung menampilkan beranda tanpa momen pembuka khas bioskop, dan ambient backdrop serta kartu poster terasa statis setelah animasi masuk selesai.
  - **Solution / State**: Ditambahkan `src/components/IntroSplash.tsx` (`~3.45s`, 0 dependensi, tanpa audio autoplay): monogram SVG `"A"` stroke-draw + pita merah `#E50914`, slit-unfold wordmark `Anideck` (`clip-path`), sapuan sinar crimson `2px` + white glint, tagline `LOCAL ANIME · MPV COCKPIT`, jeda *hold*, lalu zoom-through exit (`scale(1.65)`) yang memicu ulang animasi Hero via `heroRevealKey`. Tampil sekali per sesi (`sessionStorage` `anideck_intro_seen`), bisa di-skip (klik / `Esc` / `Space` / `Enter`), menghormati `prefers-reduced-motion`, dan bisa diputar ulang kapan saja via **`Shift + Click`** logo `Anideck`. Ditambahkan `.billboard-breathe` (`scale 1.02 ↔ 1.09`, `18s` alternate) di Library & Detail serta `.poster-sheen` kilau diagonal saat hover poster.
- [x] **MPV Fullscreen/Focus & Ponytail Backend Hardening** (23 Desember 2026):
  - **Problem**: MPV selalu terbuka windowed (tanpa `--fs`), tidak langsung fokus/restore saat reuse jendela aktif, tombol `From 00:00` kalah oleh `.watch_later` karena `--start=0` tidak dikirim, `spawn` tanpa handler `'error'`, timer IPC tidak dibersihkan dan `sendMpvCommand` tidak menunggu balasan JSON MPV, `fs.unlinkSync` gagal tanpa tangkapan bila file terkunci MPV, serta `DOKUMENTASI.md` ditulis ulang setiap 2 detik saat polling `/api/mpv-status`.
  - **Solution / State**: Diekstrak `buildMpvArgs()` (`--fs`, `--focus-on=all`, selalu `--start=<n>`, pemisah `--`), reuse window mengirim `window-minimized=false` & `fullscreen=true`, validasi `episodeLabel` + `child.on('error')`, state disimpan setelah launch/reuse berjalan, `runMpvIpc()` membersihkan timer & menunggu `request_id`/`error === 'success'`, `POST /api/delete-videos` menangkap file terkunci (`409` + `lockedFiles`), `saveState(..., syncDocs)` melewati penulisan `DOKUMENTASI.md` pada tick detik biasa, duplikasi `formatMMSS`/sanitizer poster dihapus, dan 7 assert test `buildMpvArgs` ditambahkan (`22` checks total). *(Blind `--ontop` pulse sengaja dilewati agar Alt+Tab tetap aman.)*
- [x] **Server-Side MPV Poller, Auto-Reattach & Watched Label Precedence Fix** (23 Desember 2026):
  - **Problem**: Loop polling `2s` hanya hidup di tab Firefox (`src/App.tsx`), sehingga saat tertutup MPV `--fs` fullscreen, *background timer* bisa melambat dan melewatkan menit akhir episode (seperti Frieren Ep 37 yang beku di `924s / 1441s`). Selain itu, `missedMpvPolls >= 3` mematikan pelacakan permanen tanpa re-attach, dan `DetailView.tsx` menampilkan `Stopped MM:SS` lebih dulu dibanding `Watched`.
  - **Solution / State**: Polling `2s` dipindah ke `server/anideckApi.ts` (`startMpvPoller()`/`pollMpvOnce()`, dibersihkan saat `httpServer` close atau MPV exit), timeout IPC `350ms -> 800ms`, ambang miss `3 -> 5`, serta auto-reattach (`tryReattachMpv()`) via properti `path` MPV pada startup server & `/api/library`. Di `DetailView.tsx`, urutan ternary dibalik (`isWatched` selalu diutamakan) dan tombol berubah menjadi **`All Watched · Mark Completed`** saat seluruh episode sudah selesai.

---

### 3.2. Buku Induk Tontonan Chandra (Auto-Synced Ledger)

<!-- ANIDECK_LEDGER_START -->
### 🟢 1. Sedang Ditonton (Currently Watching)

| No | Judul Kanonikal | Alias | Posisi Episode | Menit Terakhir | Progres | Catatan |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **A Place Further Than the Universe** | Sora yori mo Tooi Basho, Yorimoi, Expedsi Kutub Selatan | Eps **01** / 13 | **00:00** / 23:40 | 0 Eps Selesai | BD 1080p MKV — 13 Eps + NCOP/NCED |
| **2** | **86 - EIGHTY SIX** | Lapan Enam, Eighty Six, 86 | Eps **15** / 26 | **05:56** / 23:41 | 4 Eps Selesai | BD 1080p MKV 10-bit (Sub Indo ASS) — Part 1 & Part 2 |

### 🏆 2. Riwayat Tamat (Completed)

| No | Judul Kanonikal | Total Episode | Tanggal Tamat | Rating Pribadi | Ulasan / Catatan |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **1** | **Frieren: Beyond Journey’s End** | 38 Eps | 2026-12-23 | - | Terdeteksi otomatis dari folder anime/ |

### 📋 3. Rencana Tonton (Plan to Watch)

| No | Judul Kanonikal | Genre | Total Episode | Catatan |
| :---: | :--- | :--- | :---: | :--- |
| - | *(Daftar rencana tonton kosong)* | - | - | - |

### ⏸️ 4. Ditunda / On-Hold

| No | Judul Kanonikal | Posisi Terakhir | Alasan / Catatan |
| :---: | :--- | :---: | :--- |
| - | *(Kosong)* | - | - |
<!-- ANIDECK_LEDGER_END -->
