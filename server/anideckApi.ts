import type { Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import type { AnimeEntry, EpisodeFile, LiveMpvState } from '../src/types/anime.ts';
import { getMainEpisodes, isInsideDir, scanAnimeFolderOnDisk } from './episodeParser.ts';

const ROOT_DIR = process.cwd();
const ANIME_DIR = path.join(ROOT_DIR, 'anime');
const POSTERS_DIR = path.join(ANIME_DIR, '.posters');
const WATCH_LATER_DIR = path.join(ROOT_DIR, '.watch_later');
const STATE_FILE = path.join(ROOT_DIR, 'anideck-state.json');
const DOCS_FILE = path.join(ROOT_DIR, 'DOKUMENTASI.md');
const IPC_PIPE = '\\\\.\\pipe\\anideck-mpv-ipc';

let cachedMpvBin: string | null = null;
function resolveMpvBinary(): string {
  if (cachedMpvBin) return cachedMpvBin;

  if (process.env.MPV_PATH && fs.existsSync(process.env.MPV_PATH)) {
    cachedMpvBin = process.env.MPV_PATH;
    return cachedMpvBin;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const wingetRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetRoot)) {
      try {
        const pkgs = fs.readdirSync(wingetRoot);
        for (const pkg of pkgs) {
          if (pkg.toLowerCase().startsWith('mpv-player.mpv')) {
            const candidate = path.join(wingetRoot, pkg, 'mpv.exe');
            if (fs.existsSync(candidate)) {
              cachedMpvBin = candidate;
              return cachedMpvBin;
            }
          }
        }
      } catch {
        // Fallback to PATH
      }
    }
  }

  cachedMpvBin = 'mpv';
  return cachedMpvBin;
}

let liveMpv: LiveMpvState = {
  active: false,
  animeId: null,
  episodeLabel: null,
  fileName: null,
  seconds: 0,
  duration: 1420,
  paused: false,
};

let activePlaySession = 0;
let missedMpvPolls = 0;

const DEFAULT_STATE: { animes: AnimeEntry[] } = {
  animes: [],
};

// In-Memory RAM caches for instant reads
let memoryState: { animes: AnimeEntry[] } | null = null;
const folderScanCache = new Map<string, EpisodeFile[]>();
const syncingIds = new Set<string>();
const metadataQueue: string[] = [];
const failedSyncAt = new Map<string, number>();
let metadataQueueRunning = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let writeChain: Promise<void> = Promise.resolve();

function ensureDirectories() {
  if (!fs.existsSync(ANIME_DIR)) fs.mkdirSync(ANIME_DIR, { recursive: true });
  if (!fs.existsSync(POSTERS_DIR)) fs.mkdirSync(POSTERS_DIR, { recursive: true });
}

function loadState(): { animes: AnimeEntry[] } {
  ensureDirectories();
  if (memoryState) return memoryState;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
      if (parsed && Array.isArray(parsed.animes)) {
        memoryState = parsed;
        return memoryState!;
      }
    }
  } catch {
    // Preserve corrupt state file before falling back so history is never silently destroyed
    try {
      if (fs.existsSync(STATE_FILE)) {
        const backupPath = path.join(ROOT_DIR, `anideck-state.corrupt.${Date.now()}.json`);
        fs.copyFileSync(STATE_FILE, backupPath);
      }
    } catch {
      // Ignore backup error
    }
  }
  memoryState = structuredClone(DEFAULT_STATE);
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(memoryState, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STATE_FILE);
  return memoryState;
}

function flushStateToDisk(state: { animes: AnimeEntry[] }): Promise<void> {
  const snapshot = JSON.stringify(state, null, 2);
  writeChain = writeChain
    .then(async () => {
      const tmpFile = `${STATE_FILE}.tmp`;
      await fs.promises.writeFile(tmpFile, snapshot, 'utf-8');
      await fs.promises.rename(tmpFile, STATE_FILE);
      await syncMarkdownLedger(state);
    })
    .catch(() => {});
  return writeChain;
}

function saveState(state: { animes: AnimeEntry[] }, immediate = false) {
  memoryState = state;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (immediate) {
    flushStateToDisk(state);
    return;
  }
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushStateToDisk(state);
  }, 150);
}

function scanAnimeFolder(folderName: string, forceRescan = false): EpisodeFile[] {
  if (!forceRescan && folderScanCache.has(folderName)) {
    return folderScanCache.get(folderName)!;
  }
  const results = scanAnimeFolderOnDisk(ANIME_DIR, folderName);
  folderScanCache.set(folderName, results);
  return results;
}

async function downloadPosterToLocal(
  animeId: string,
  remoteUrl: string,
  forceOverwrite = false
): Promise<string | null> {
  try {
    ensureDirectories();
    const safeFile = `${animeId.replace(/[^a-z0-9-_]/gi, '_')}.jpg`;
    const localPath = path.join(POSTERS_DIR, safeFile);
    if (!forceOverwrite && fs.existsSync(localPath) && fs.statSync(localPath).size > 1000) {
      return `/api/poster/${safeFile}`;
    }
    const res = await fetch(remoteUrl);
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 500) return null;
    await fs.promises.writeFile(localPath, buffer);
    return forceOverwrite ? `/api/poster/${safeFile}?v=${Date.now()}` : `/api/poster/${safeFile}`;
  } catch {
    return null;
  }
}

interface RemoteAnimeMeta {
  mal_id: number;
  title: string;
  title_english?: string;
  title_synonyms?: string[];
  episodes?: number;
  score?: number;
  year?: number;
  images: { jpg: { large_image_url?: string; image_url?: string } };
  studios?: { name: string }[];
  genres?: { name: string }[];
}

async function searchAniList(query: string, limit: number): Promise<RemoteAnimeMeta[]> {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      query:
        'query ($search: String, $perPage: Int) { Page(perPage: $perPage) { media(search: $search, type: ANIME, isAdult: false) { id idMal title { english romaji } synonyms episodes averageScore seasonYear genres coverImage { extraLarge large } studios(isMain: true) { nodes { name } } } } }',
      variables: { search: query, perPage: limit },
    }),
  });
  if (!res.ok) return [];
  const json: any = await res.json();
  const list: any[] = json?.data?.Page?.media || [];
  return list.map((m) => ({
    mal_id: m.idMal || m.id,
    title: m.title?.romaji || m.title?.english || query,
    title_english: m.title?.english || undefined,
    title_synonyms: Array.isArray(m.synonyms) ? m.synonyms.slice(0, 4) : [],
    episodes: m.episodes || undefined,
    score: typeof m.averageScore === 'number' ? Math.round(m.averageScore) / 10 : undefined,
    year: m.seasonYear || undefined,
    images: {
      jpg: {
        large_image_url: m.coverImage?.extraLarge || m.coverImage?.large,
        image_url: m.coverImage?.large || m.coverImage?.extraLarge,
      },
    },
    studios: (m.studios?.nodes || []).map((s: { name: string }) => ({ name: s.name })),
    genres: (m.genres || []).map((g: string) => ({ name: g })),
  }));
}

async function searchJikan(query: string, limit: number): Promise<RemoteAnimeMeta[]> {
  const res = await fetch(
    `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=${limit}&sfw=true`,
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) return [];
  const data: any = await res.json();
  return Array.isArray(data?.data) ? data.data : [];
}

async function searchAnimeMetadata(query: string, limit = 8): Promise<RemoteAnimeMeta[]> {
  try {
    const anilist = await searchAniList(query, limit);
    if (anilist.length > 0) return anilist;
  } catch {
    // Fall through to Jikan
  }
  try {
    return await searchJikan(query, limit);
  } catch {
    return [];
  }
}

async function ensureLocalPosterAndMetadata(
  anime: AnimeEntry,
  state: { animes: AnimeEntry[] },
  forceOverwrite = false
): Promise<boolean> {
  if (syncingIds.has(anime.id)) return false;
  ensureDirectories();
  const safeFile = `${anime.id.replace(/[^a-z0-9-_]/gi, '_')}.jpg`;
  const localPath = path.join(POSTERS_DIR, safeFile);

  if (!forceOverwrite && fs.existsSync(localPath) && fs.statSync(localPath).size > 1000) {
    const localUrl = `/api/poster/${safeFile}`;
    if (!anime.posterUrl || !anime.posterUrl.startsWith('/api/poster/')) {
      anime.posterUrl = localUrl;
      saveState(state);
      return true;
    }
    return false;
  }

  syncingIds.add(anime.id);
  try {
    if (anime.posterUrl && /^https?:\/\//i.test(anime.posterUrl)) {
      const localUrl = await downloadPosterToLocal(anime.id, anime.posterUrl, forceOverwrite);
      if (localUrl) {
        anime.posterUrl = localUrl;
        saveState(state);
        return true;
      }
    }

    const query = (anime.folderName || anime.title || '').trim();
    if (!query) return false;
    const matches = await searchAnimeMetadata(query, 1);
    const item = matches[0];
    if (!item) {
      failedSyncAt.set(anime.id, Date.now());
      return false;
    }

    const canonical = item.title_english || item.title;
    if (anime.title === anime.folderName && canonical) {
      anime.title = canonical;
    }
    anime.malId = anime.malId || item.mal_id;
    anime.score = anime.score || item.score;
    anime.studio = anime.studio || item.studios?.[0]?.name;
    anime.genres = anime.genres?.length
      ? anime.genres
      : item.genres?.map((g) => g.name).slice(0, 4);
    if (!anime.aliases.includes(item.title)) {
      anime.aliases = Array.from(new Set([...anime.aliases, item.title])).slice(0, 4);
    }

    const remoteImg = item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
    if (remoteImg) {
      const localUrl = await downloadPosterToLocal(anime.id, remoteImg, forceOverwrite);
      anime.posterUrl = localUrl || remoteImg;
    }
    failedSyncAt.delete(anime.id);
    saveState(state);
    return true;
  } catch {
    failedSyncAt.set(anime.id, Date.now());
    return false;
  } finally {
    syncingIds.delete(anime.id);
  }
}

function enqueueMetadataSync(animes: AnimeEntry[], force = false) {
  const now = Date.now();
  for (const anime of animes) {
    const safeFile = `${anime.id.replace(/[^a-z0-9-_]/gi, '_')}.jpg`;
    const localPath = path.join(POSTERS_DIR, safeFile);
    const hasLocalPoster = fs.existsSync(localPath) && fs.statSync(localPath).size > 1000;
    const needsMeta = !hasLocalPoster || !anime.posterUrl?.startsWith('/api/poster/');

    if (!needsMeta) continue;
    if (!force) {
      const lastFail = failedSyncAt.get(anime.id);
      if (lastFail && now - lastFail < 60_000) continue;
    }
    if (!metadataQueue.includes(anime.id) && !syncingIds.has(anime.id)) {
      metadataQueue.push(anime.id);
    }
  }

  if (metadataQueueRunning || metadataQueue.length === 0) return;
  metadataQueueRunning = true;

  (async () => {
    try {
      while (metadataQueue.length > 0) {
        const nextId = metadataQueue.shift()!;
        const state = loadState();
        const target = state.animes.find((a) => a.id === nextId);
        if (target) {
          await ensureLocalPosterAndMetadata(target, state);
          if (metadataQueue.length > 0) {
            await new Promise((r) => setTimeout(r, 450));
          }
        }
      }
    } finally {
      metadataQueueRunning = false;
    }
  })();
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

async function syncMarkdownLedger(state: { animes: AnimeEntry[] }) {
  try {
    if (!fs.existsSync(DOCS_FILE)) return;
    const raw = await fs.promises.readFile(DOCS_FILE, 'utf-8');
    const markerStart = '<!-- ANIDECK_LEDGER_START -->';
    const markerEnd = '<!-- ANIDECK_LEDGER_END -->';
    const startIdx = raw.indexOf(markerStart);
    const endIdx = raw.indexOf(markerEnd);
    if (startIdx === -1 || endIdx === -1) return;

    const watching = state.animes.filter((a) => a.status === 'watching');
    const completed = state.animes.filter((a) => a.status === 'completed');
    const plan = state.animes.filter((a) => a.status === 'plan');
    const onHold = state.animes.filter((a) => a.status === 'on_hold');

    const watchingRows =
      watching.length > 0
        ? watching
            .map(
              (a, i) =>
                `| **${i + 1}** | **${a.title}** | ${a.aliases.join(', ') || '-'} | Eps **${a.currentEpisodeLabel}** / ${a.totalEpisodes || '?'} | **${formatMMSS(a.currentSeconds)}** / ${formatMMSS(a.durationSeconds)} | ${a.watchedEpisodes.length} Eps Selesai | ${a.notes || '-'} |`
            )
            .join('\n')
        : '| - | *(Belum ada anime yang sedang ditonton)* | - | - | - | - | - |';

    const completedRows =
      completed.length > 0
        ? completed
            .map(
              (a, i) =>
                `| **${i + 1}** | **${a.title}** | ${a.totalEpisodes || '?'} Eps | ${a.completedAt || '-'} | ${a.personalRating ? `⭐ ${a.personalRating}/10` : '-'} | ${a.notes || '-'} |`
            )
            .join('\n')
        : '| - | *(Belum ada entri tamat)* | - | - | - | - |';

    const planRows =
      plan.length > 0
        ? plan
            .map(
              (a, i) =>
                `| **${i + 1}** | **${a.title}** | ${(a.genres || []).join(', ') || '-'} | ${a.totalEpisodes || '?'} Eps | ${a.notes || '-'} |`
            )
            .join('\n')
        : '| - | *(Daftar rencana tonton kosong)* | - | - | - |';

    const holdRows =
      onHold.length > 0
        ? onHold
            .map(
              (a, i) =>
                `| **${i + 1}** | **${a.title}** | Eps ${a.currentEpisodeLabel} (${formatMMSS(a.currentSeconds)}) | ${a.notes || '-'} |`
            )
            .join('\n')
        : '| - | *(Kosong)* | - | - |';

    const ledgerBlock = `${markerStart}
### 🟢 1. Sedang Ditonton (Currently Watching)

| No | Judul Kanonikal | Alias | Posisi Episode | Menit Terakhir | Progres | Catatan |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
${watchingRows}

### 🏆 2. Riwayat Tamat (Completed)

| No | Judul Kanonikal | Total Episode | Tanggal Tamat | Rating Pribadi | Ulasan / Catatan |
| :---: | :--- | :---: | :---: | :---: | :--- |
${completedRows}

### 📋 3. Rencana Tonton (Plan to Watch)

| No | Judul Kanonikal | Genre | Total Episode | Catatan |
| :---: | :--- | :--- | :---: | :--- |
${planRows}

### ⏸️ 4. Ditunda / On-Hold

| No | Judul Kanonikal | Posisi Terakhir | Alasan / Catatan |
| :---: | :--- | :---: | :--- |
${holdRows}
${markerEnd}`;

    const updated =
      raw.slice(0, startIdx) + ledgerBlock + raw.slice(endIdx + markerEnd.length);
    await fs.promises.writeFile(DOCS_FILE, updated, 'utf-8');
  } catch {
    // Ignore doc sync errors
  }
}

function normalizeForMatch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isFolderMatchingAnime(folderName: string, anime: AnimeEntry): boolean {
  const fLower = folderName.toLowerCase().trim();
  if (
    anime.folderName?.toLowerCase() === fLower ||
    anime.title.toLowerCase() === fLower ||
    anime.aliases.some((al) => al.toLowerCase() === fLower)
  ) {
    return true;
  }

  if (!anime.folderName) {
    const fNorm = normalizeForMatch(folderName);
    if (fNorm.length >= 3) {
      const candidates = [anime.title, ...anime.aliases].map(normalizeForMatch).filter(Boolean);
      if (candidates.some((c) => c.includes(fNorm) || fNorm.includes(c))) {
        return true;
      }
    }
  }
  return false;
}

function autoDiscoverFolders(state: { animes: AnimeEntry[] }, forceRescan = false): boolean {
  ensureDirectories();
  const dirs = fs
    .readdirSync(ANIME_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'));

  let changed = false;
  for (const d of dirs) {
    const existing = state.animes.find((a) => isFolderMatchingAnime(d.name, a));
    const files = scanAnimeFolder(d.name, forceRescan);
    const mainFiles = getMainEpisodes(files);
    if (!existing) {
      const firstMain = mainFiles[0];
      const newEntry: AnimeEntry = {
        id: d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: d.name,
        aliases: [d.name],
        status: 'watching',
        currentEpisode: firstMain?.episodeNum && firstMain.episodeNum < 900 ? firstMain.episodeNum : 1,
        currentEpisodeLabel: firstMain?.episodeLabel || '01',
        currentSeconds: 0,
        durationSeconds: 1420,
        totalEpisodes: mainFiles.length || 12,
        folderName: d.name,
        startedAt: new Date().toISOString().slice(0, 10),
        notes: 'Terdeteksi otomatis dari folder anime/',
        watchedEpisodes: [],
        episodeProgress: {},
      };
      state.animes.unshift(newEntry);
      changed = true;
    } else {
      if (!existing.folderName) {
        existing.folderName = d.name;
        changed = true;
      }
      if (existing.status === 'plan' && files.length > 0) {
        existing.status = 'watching';
        changed = true;
      }
    }
  }
  return changed;
}

function queryMpvProperty(property: string): Promise<unknown> {
  return new Promise((resolve) => {
    const client = net.connect(IPC_PIPE, () => {
      const cmd = JSON.stringify({ command: ['get_property', property] }) + '\n';
      client.write(cmd);
    });
    let resolved = false;
    client.on('data', (chunk) => {
      if (resolved) return;
      resolved = true;
      try {
        const lines = chunk.toString().trim().split('\n');
        const parsed = JSON.parse(lines[0]);
        resolve(parsed.error === 'success' ? parsed.data : null);
      } catch {
        resolve(null);
      }
      client.end();
    });
    client.on('error', () => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        client.destroy();
        resolve(null);
      }
    }, 350);
  });
}

function sendMpvCommand(command: unknown[]): Promise<boolean> {
  return new Promise((resolve) => {
    const client = net.connect(IPC_PIPE, () => {
      const cmd = JSON.stringify({ command }) + '\n';
      client.write(cmd);
      client.end();
      resolve(true);
    });
    client.on('error', () => resolve(false));
    setTimeout(() => {
      client.destroy();
      resolve(false);
    }, 350);
  });
}

function isSafeAnimeFile(targetPath: string): boolean {
  const resolvedPosters = path.resolve(POSTERS_DIR);
  const resolvedTarget = path.resolve(targetPath);
  return (
    isInsideDir(ANIME_DIR, resolvedTarget) &&
    resolvedTarget !== resolvedPosters &&
    !isInsideDir(POSTERS_DIR, resolvedTarget)
  );
}

export function anideckLocalApi(): Plugin {
  return {
    name: 'anideck-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();

        // GET /api/poster/:filename -> Serve locally cached poster from disk
        if (req.url.startsWith('/api/poster/') && req.method === 'GET') {
          const rawName = decodeURIComponent(req.url.replace('/api/poster/', '').split('?')[0]);
          const safeName = path.basename(rawName);
          const filePath = path.join(POSTERS_DIR, safeName);
          if (isInsideDir(POSTERS_DIR, filePath) && fs.existsSync(filePath)) {
            res.setHeader('Content-Type', 'image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=31536000');
            fs.createReadStream(filePath).pipe(res);
            return;
          }
          res.statusCode = 404;
          res.end('Poster not found');
          return;
        }

        res.setHeader('Content-Type', 'application/json');

        const readBody = (): Promise<any> =>
          new Promise((resolve) => {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
              try {
                resolve(body ? JSON.parse(body) : {});
              } catch {
                resolve({});
              }
            });
          });

        // GET /api/search-anime?q=... -> Unified AniList primary + Jikan fallback search
        if (req.url.startsWith('/api/search-anime') && req.method === 'GET') {
          const u = new URL(req.url, 'http://localhost:5177');
          const q = (u.searchParams.get('q') || '').trim();
          const data = q.length >= 2 ? await searchAnimeMetadata(q, 10) : [];
          res.end(JSON.stringify({ data }));
          return;
        }

        // GET /api/library
        if (req.url.startsWith('/api/library') && req.method === 'GET') {
          const forceRescan = req.url.includes('rescan=1');
          if (forceRescan) {
            folderScanCache.clear();
            failedSyncAt.clear();
          }

          const state = loadState();
          if (autoDiscoverFolders(state, forceRescan)) {
            saveState(state);
          }

          enqueueMetadataSync(state.animes, forceRescan);

          const enriched = state.animes.map((anime) => {
            const files = anime.folderName
              ? scanAnimeFolder(anime.folderName, forceRescan)
              : [];
            const totalDiskMB = Math.round(files.reduce((sum, f) => sum + (f.sizeMB || 0), 0));
            return {
              ...anime,
              hasLocalFiles: files.length > 0,
              localFiles: files,
              totalDiskMB,
            };
          });
          res.end(
            JSON.stringify({
              animeDir: ANIME_DIR,
              animes: enriched,
              liveMpv,
              syncingMetadata: metadataQueueRunning || syncingIds.size > 0,
            })
          );
          return;
        }

        // GET /api/mpv-status
        if (req.url === '/api/mpv-status' && req.method === 'GET') {
          if (liveMpv.active && liveMpv.animeId && liveMpv.episodeLabel) {
            const [pos, dur, paused] = await Promise.all([
              queryMpvProperty('time-pos'),
              queryMpvProperty('duration'),
              queryMpvProperty('pause'),
            ]);
            if (typeof pos === 'number') {
              missedMpvPolls = 0;
              liveMpv.seconds = Math.floor(pos);
              if (typeof dur === 'number' && dur > 0) liveMpv.duration = Math.floor(dur);
              if (typeof paused === 'boolean') liveMpv.paused = paused;

              const state = loadState();
              const anime = state.animes.find((a) => a.id === liveMpv.animeId);
              if (anime) {
                const files = anime.folderName ? scanAnimeFolder(anime.folderName) : [];
                const activeFile = files.find((f) => f.episodeLabel === liveMpv.episodeLabel);
                const isBonusFile = Boolean(activeFile?.isBonus);

                anime.lastWatchedAt = new Date().toISOString();
                anime.currentEpisodeLabel = liveMpv.episodeLabel;
                const parsedNum = parseFloat(liveMpv.episodeLabel);
                if (!Number.isNaN(parsedNum) && !isBonusFile) anime.currentEpisode = parsedNum;
                anime.currentSeconds = liveMpv.seconds;
                anime.durationSeconds = liveMpv.duration;
                anime.episodeProgress[liveMpv.episodeLabel] = {
                  seconds: liveMpv.seconds,
                  duration: liveMpv.duration,
                };
                if (
                  !isBonusFile &&
                  liveMpv.duration > 60 &&
                  liveMpv.seconds / liveMpv.duration >= 0.85 &&
                  !anime.watchedEpisodes.includes(liveMpv.episodeLabel)
                ) {
                  anime.watchedEpisodes.push(liveMpv.episodeLabel);
                }
                saveState(state);
              }
            } else {
              missedMpvPolls++;
              if (missedMpvPolls >= 3) {
                liveMpv.active = false;
                liveMpv.paused = false;
                saveState(loadState(), true);
              }
            }
          }
          res.end(JSON.stringify(liveMpv));
          return;
        }

        // POST /api/play -> Reuse active MPV window over IPC when open, or spawn a clean single session
        if (req.url === '/api/play' && req.method === 'POST') {
          const { animeId, episodeLabel, fullPath, startSeconds } = await readBody();
          if (typeof fullPath !== 'string' || !isSafeAnimeFile(fullPath)) {
            res.statusCode = 403;
            res.end(JSON.stringify({ error: 'Path video harus berada di dalam folder anime/.' }));
            return;
          }
          if (!fs.existsSync(fullPath)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'File video tidak ditemukan di disk.' }));
            return;
          }

          if (!fs.existsSync(WATCH_LATER_DIR)) {
            fs.mkdirSync(WATCH_LATER_DIR, { recursive: true });
          }

          const startSec =
            typeof startSeconds === 'number' && Number.isFinite(startSeconds) && startSeconds > 0
              ? Math.floor(startSeconds)
              : 0;

          const state = loadState();
          const anime = state.animes.find((a) => a.id === animeId);
          const knownDuration =
            anime?.episodeProgress?.[episodeLabel]?.duration || anime?.durationSeconds || 1420;

          if (anime) {
            anime.lastWatchedAt = new Date().toISOString();
            if (anime.status === 'plan') anime.status = 'watching';
            anime.currentEpisodeLabel = episodeLabel;
            const parsedNum = parseFloat(episodeLabel);
            if (!Number.isNaN(parsedNum)) anime.currentEpisode = parsedNum;
            anime.currentSeconds = startSec;
            anime.durationSeconds = knownDuration;
            saveState(state);
          }

          // Try loading directly inside existing MPV window so episode switches never stack windows or drop IPC
          let reusedWindow = false;
          if (liveMpv.active) {
            await sendMpvCommand(['set_property', 'start', startSec > 5 ? String(startSec) : 'none']);
            reusedWindow = await sendMpvCommand(['loadfile', fullPath, 'replace']);
            if (reusedWindow) {
              await sendMpvCommand(['set_property', 'pause', false]);
            }
          }

          missedMpvPolls = 0;
          liveMpv = {
            active: true,
            animeId,
            episodeLabel,
            fileName: path.basename(fullPath),
            seconds: startSec,
            duration: knownDuration,
            paused: false,
          };

          if (!reusedWindow) {
            const mpvBin = resolveMpvBinary();
            const args = [
              `--input-ipc-server=${IPC_PIPE}`,
              '--save-position-on-quit',
              '--watch-later-options=start',
              `--watch-later-directory=${WATCH_LATER_DIR}`,
              '--write-filename-in-watch-later-config',
            ];
            if (startSec > 5) {
              args.push(`--start=${startSec}`);
            }
            // '--' stops filenames starting with '-' from being parsed as MPV options
            args.push('--', fullPath);

            const mySession = ++activePlaySession;
            const child = spawn(mpvBin, args, {
              detached: true,
              stdio: 'ignore',
            });

            child.on('exit', () => {
              if (mySession === activePlaySession) {
                liveMpv.active = false;
                liveMpv.paused = false;
                saveState(loadState(), true);
              }
            });

            child.unref();
          }

          res.end(JSON.stringify({ ok: true, liveMpv, reusedWindow }));
          return;
        }

        // POST /api/update-anime
        if (req.url === '/api/update-anime' && req.method === 'POST') {
          const payload = await readBody();
          const { localFiles, hasLocalFiles, totalDiskMB, forceOverwritePoster, ...cleanPayload } =
            payload;
          const state = loadState();
          const idx = state.animes.findIndex((a) => a.id === cleanPayload.id);
          let targetEntry: AnimeEntry;
          if (idx !== -1) {
            state.animes[idx] = { ...state.animes[idx], ...cleanPayload };
            targetEntry = state.animes[idx];
          } else {
            state.animes.unshift(cleanPayload);
            targetEntry = cleanPayload;
          }
          if (targetEntry.posterUrl && /^https?:\/\//i.test(targetEntry.posterUrl)) {
            const localUrl = await downloadPosterToLocal(
              targetEntry.id,
              targetEntry.posterUrl,
              Boolean(forceOverwritePoster)
            );
            if (localUrl) targetEntry.posterUrl = localUrl;
          } else if (!targetEntry.posterUrl) {
            await ensureLocalPosterAndMetadata(targetEntry, state, true);
          }
          saveState(state);
          res.end(
            JSON.stringify({
              ok: true,
              posterUrl: targetEntry.posterUrl,
              anime: targetEntry,
            })
          );
          return;
        }

        // POST /api/prepare-folder
        if (req.url === '/api/prepare-folder' && req.method === 'POST') {
          const { id, title } = await readBody();
          const safeFolder = String(title || id || 'Anime')
            .replace(/[<>:"/\\|?*]+/g, ' ')
            .replace(/\.+$/g, '')
            .replace(/\s+/g, ' ')
            .trim();
          const targetDir = path.join(ANIME_DIR, safeFolder);
          if (!safeFolder || !isSafeAnimeFile(targetDir)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Nama folder tidak valid.' }));
            return;
          }
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }
          const state = loadState();
          const anime = state.animes.find((a) => a.id === id);
          if (anime) {
            anime.folderName = safeFolder;
            saveState(state);
          }
          spawn('explorer.exe', [targetDir], { detached: true, stdio: 'ignore' }).unref();
          res.end(JSON.stringify({ ok: true, folderName: safeFolder, opened: targetDir }));
          return;
        }

        // POST /api/delete-anime
        if (req.url === '/api/delete-anime' && req.method === 'POST') {
          const { id } = await readBody();
          const state = loadState();
          const target = state.animes.find((a) => a.id === id);
          state.animes = state.animes.filter((a) => a.id !== id);
          if (target?.posterUrl?.startsWith('/api/poster/')) {
            const stillUsed = state.animes.some((a) => a.posterUrl === target.posterUrl);
            if (!stillUsed) {
              const posterName = path.basename(
                decodeURIComponent(target.posterUrl.replace('/api/poster/', '').split('?')[0])
              );
              const posterPath = path.join(POSTERS_DIR, posterName);
              if (isInsideDir(POSTERS_DIR, posterPath) && fs.existsSync(posterPath)) {
                try {
                  fs.unlinkSync(posterPath);
                } catch {
                  // Ignore unlink errors
                }
              }
            }
          }
          saveState(state, true);
          res.end(JSON.stringify({ ok: true }));
          return;
        }

        // POST /api/delete-videos -> Steam-style Storage Cleaner keeping poster & watch history intact
        if (req.url === '/api/delete-videos' && req.method === 'POST') {
          const { id, mode, fullPath, episodeLabel, rating, review } = await readBody();
          const state = loadState();
          const anime = state.animes.find((a) => a.id === id);
          if (!anime) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Anime entry not found' }));
            return;
          }

          let deletedCount = 0;
          let freedMB = 0;
          const files = anime.folderName ? scanAnimeFolder(anime.folderName, true) : [];

          if (mode === 'single' && typeof fullPath === 'string') {
            if (isSafeAnimeFile(fullPath) && fs.existsSync(fullPath)) {
              const stat = fs.statSync(fullPath);
              freedMB = Math.round((stat.size / (1024 * 1024)) * 10) / 10;
              fs.unlinkSync(fullPath);
              deletedCount = 1;
              const targetFile = files.find((f) => path.resolve(f.fullPath) === path.resolve(fullPath));
              if (
                episodeLabel &&
                !targetFile?.isBonus &&
                !anime.watchedEpisodes.includes(episodeLabel)
              ) {
                anime.watchedEpisodes.push(episodeLabel);
              }
            }
          } else if (mode === 'watched_only') {
            const watchedSet = new Set(anime.watchedEpisodes || []);
            for (const f of files) {
              if (watchedSet.has(f.episodeLabel) && isSafeAnimeFile(f.fullPath) && fs.existsSync(f.fullPath)) {
                freedMB += f.sizeMB || 0;
                fs.unlinkSync(f.fullPath);
                deletedCount++;
              }
            }
          } else {
            for (const f of files) {
              if (isSafeAnimeFile(f.fullPath) && fs.existsSync(f.fullPath)) {
                freedMB += f.sizeMB || 0;
                fs.unlinkSync(f.fullPath);
                deletedCount++;
              }
            }
            if (anime.folderName) {
              const seriesDir = path.join(ANIME_DIR, anime.folderName);
              if (isSafeAnimeFile(seriesDir) && fs.existsSync(seriesDir)) {
                try {
                  fs.rmSync(seriesDir, { recursive: true, force: true });
                } catch {
                  // Ignore if locked
                }
              }
            }

            const today = new Date().toISOString().slice(0, 10);
            const mainFiles = getMainEpisodes(files);
            const totalEps = Math.max(anime.totalEpisodes || 0, mainFiles.length || 12);
            const allLabels =
              mainFiles.length > 0
                ? mainFiles.map((f) => f.episodeLabel)
                : Array.from({ length: totalEps }, (_, i) => String(i + 1).padStart(2, '0'));

            anime.status = 'completed';
            anime.totalEpisodes = totalEps;
            anime.currentEpisode = totalEps;
            anime.currentEpisodeLabel =
              allLabels[allLabels.length - 1] || String(totalEps).padStart(2, '0');
            anime.currentSeconds = anime.durationSeconds || 1420;
            anime.watchedEpisodes = Array.from(
              new Set([...(anime.watchedEpisodes || []), ...allLabels])
            );
            anime.completedAt = anime.completedAt || today;
            anime.lastWatchedAt = new Date().toISOString();
            if (typeof rating === 'number') anime.personalRating = rating;
            if (typeof review === 'string' && review.trim()) anime.notes = review.trim();
          }

          folderScanCache.clear();
          saveState(state, true);
          res.end(
            JSON.stringify({
              ok: true,
              deletedCount,
              freedMB: Math.round(freedMB),
              anime,
            })
          );
          return;
        }

        // POST /api/mpv-command -> Live MPV Remote Control via Named Pipe IPC
        if (req.url === '/api/mpv-command' && req.method === 'POST') {
          const { command } = await readBody();
          if (Array.isArray(command)) {
            const ok = await sendMpvCommand(command);
            res.end(JSON.stringify({ ok }));
            return;
          }
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Invalid MPV command array' }));
          return;
        }

        // POST /api/import-backup
        if (req.url === '/api/import-backup' && req.method === 'POST') {
          const { animes: importedAnimes } = await readBody();
          if (!Array.isArray(importedAnimes)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid backup format' }));
            return;
          }
          const state = loadState();
          const byId = new Map(state.animes.map((a) => [a.id, a]));
          for (const item of importedAnimes) {
            if (item && item.id && item.title) {
              const { localFiles, hasLocalFiles, totalDiskMB, ...clean } = item;
              byId.set(clean.id, { ...(byId.get(clean.id) || {}), ...clean });
            }
          }
          state.animes = Array.from(byId.values());
          saveState(state, true);
          res.end(JSON.stringify({ ok: true, count: state.animes.length }));
          return;
        }

        // POST /api/open-folder
        if (req.url === '/api/open-folder' && req.method === 'POST') {
          const { folderName } = await readBody();
          const target = folderName ? path.join(ANIME_DIR, String(folderName)) : ANIME_DIR;
          if (folderName && !isSafeAnimeFile(target)) {
            res.statusCode = 403;
            res.end(JSON.stringify({ error: 'Akses folder di luar anime/ ditolak.' }));
            return;
          }
          if (!fs.existsSync(target)) {
            fs.mkdirSync(target, { recursive: true });
          }
          spawn('explorer.exe', [target], { detached: true, stdio: 'ignore' }).unref();
          res.end(JSON.stringify({ ok: true, opened: target }));
          return;
        }

        next();
      });
    },
  };
}
