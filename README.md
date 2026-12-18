# 🎬 Anideck

> **Tactile Local Anime Watchlist Tracker & MPV Media Player IPC Cockpit**

Anideck is a tactile desktop-web companion engineered for local `.mkv` anime enthusiasts who use **MPV Media Player**. It bridges the gap between local high-bitrate 10-bit video playback and modern streaming conveniences by tracking exact episode numbers, resume timestamps (`MM:SS`), and permanent watch history.

---

## ✨ Key Features

- **⏱️ Exact Episode & Timestamp Tracking**: Always know which episode you are on and the exact minute and second (`MM:SS`) where you stopped watching.
- **🔌 Single-Window MPV Named Pipe IPC Bridge**: Launch or switch episodes directly inside a single `mpv` window starting at your exact timestamp (`MM:SS`) with live playback telemetry (`time-pos`, `duration`, `pause`), header remote controls (`-10s`, `Pause/Play`, `+10s`, `Skip OP +85s`, `Next Ep`, `Bookmark`), and keyboard shortcuts.
- **🧠 Permanent Watchlist Memory**: Keep a lifelong record of **Currently Watching**, **Completed**, **Plan to Watch**, and **On-Hold** series—even after deleting heavy `.mkv` archives to free up disk space, protected by atomic state writes.
- **🔢 Natural Float Episode & Bonus Parser**: Accurately sorts multi-cour folders (`Part 1`, `Part 2`), OVAs, decimal recap episodes (`11` ➔ `11.5 OVA`, `18` ➔ `18.5`), and separates creditless extras (`NCOP`/`NCED`) into a dedicated shelf.
- **🛡️ Anti-Duplicate Watchlist Guard & Dual-Provider Metadata**: Powered by **AniList GraphQL** (primary) with **Jikan v4 (MyAnimeList)** fallback to fetch canonical titles, studio metadata, and locally cached offline posters.
- **🧹 Steam-Style Storage Cleaner**: Free up gigabytes of `.mkv` video files with one click while keeping your locally cached `.jpg` posters, ratings, and watch history 100% intact.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Canvas Confetti
- **Local Runtime Bridge**: Vite Server Middleware (`server/anideckApi.ts`, `server/episodeParser.ts` using `node:fs`, `node:child_process`, `node:net`)
- **Media Player Integration**: MPV Media Player (`--input-ipc-server`, `--save-position-on-quit`)
- **Metadata API**: AniList GraphQL API (primary) + Jikan REST API v4 (fallback)

---

## 🚀 Getting Started

```bash
# Clone the repository
git clone https://github.com/channdraa-afk/Anideck.git
cd Anideck

# Install dependencies
npm install

# Run built-in parser & path guard assertions
npm test

# Start the local cockpit
npm run dev
```

Place your local anime folders inside the `anime/` directory (automatically ignored by Git) to enable one-click MPV playback and automatic episode discovery.
