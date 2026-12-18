import type { EpisodeFile, JikanAnimeItem } from '../types/anime';

export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '00:00';
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDiskSize(sizeMB?: number): string {
  if (!sizeMB || !Number.isFinite(sizeMB) || sizeMB <= 0) return '0 MB';
  if (sizeMB >= 1024) {
    return `${(sizeMB / 1024).toFixed(2)} GB`;
  }
  return `${Math.round(sizeMB)} MB`;
}

export function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseSafeInt(raw: string | number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const n = typeof raw === 'number' ? raw : parseInt(String(raw || '0'), 10);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function getMainEpisodes(files?: EpisodeFile[]): EpisodeFile[] {
  if (!files || files.length === 0) return [];
  const main = files.filter((f) => !f.isBonus);
  return main.length > 0 ? main : files;
}

export function getBonusEpisodes(files?: EpisodeFile[]): EpisodeFile[] {
  if (!files || files.length === 0) return [];
  return files.filter((f) => Boolean(f.isBonus));
}

// Deduplicate split parts (Part 2, Cour 2, Season 2) without truncating distinct series like FMA vs FMA Brotherhood
export function deduplicateJikanParts(items: JikanAnimeItem[]): JikanAnimeItem[] {
  const seenBase = new Set<string>();
  const clean: JikanAnimeItem[] = [];

  for (const item of items) {
    const title = item.title_english || item.title || '';
    const baseKey = title
      .toLowerCase()
      .replace(/\b(part\s*\d+|cour\s*\d+|\d+(?:st|nd|rd|th)\s*season|season\s*\d+|ova|special)\b/gi, '')
      .replace(/[^a-z0-9]/g, '');

    if (!baseKey || seenBase.has(baseKey)) continue;
    seenBase.add(baseKey);
    clean.push(item);
  }
  return clean;
}
