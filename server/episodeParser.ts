import fs from 'node:fs';
import path from 'node:path';
import type { EpisodeFile } from '../src/types/anime.ts';

const VIDEO_EXT_RE = /\.(mkv|mp4|avi|webm|m4v)$/i;
const LEGIT_PART_RE = /^(part|season|cour|s|vol|volume|bd-?box)\s*\d+/i;
const BONUS_TOKEN_RE = /\b(NCOP|NCED|PV|CM|TRAILER|MENU|SPECIAL)\b/i;

function stripReleaseTags(name: string): string {
  return name
    // Strip CRC32 hashes like [A1B2C3D4]
    .replace(/\[[0-9a-f]{8}\]/gi, ' ')
    // Strip parenthesized/bracketed tags containing resolution, codecs, or release metadata (keep pure numeric brackets like [01])
    .replace(/[\[(][^\]\)]*(?:2160p|1080p|720p|480p|360p|4k|bit|x26[45]|h\.?26[45]|hevc|av1|aac|flac|ddp|ac3|bdrip|web-?dl|bluray|bd|dual[- ]?audio|sub|multi)[^\]\)]*[\])]/gi, ' ')
    // Strip standalone resolution, bit-depth, codec, audio channel tokens
    .replace(/\b(?:2160|1080|720|480|360)p\b/gi, ' ')
    .replace(/\b(?:8|10)-?bit\b/gi, ' ')
    .replace(/\b[xh]\.?26[45]\b/gi, ' ')
    .replace(/\b(?:hevc|av1|bdrip|bluray|web-?dl)\b/gi, ' ')
    .replace(/\b(?:aac|flac|ddp|ac3)\s*\d(?:\.\d)?\b/gi, ' ')
    .replace(/\(\s*(?:19|20)\d{2}\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatEpisodeNum(raw: string, num: number, suffix = ''): string {
  if (!suffix && Number.isInteger(num) && num >= 0 && num < 100) {
    return String(num).padStart(2, '0');
  }
  return `${raw}${suffix}`;
}

export function parseEpisodeFromFilename(fileName: string): {
  num: number;
  label: string;
  isBonus?: boolean;
} {
  const withoutExt = fileName.replace(VIDEO_EXT_RE, '');

  // 1. Detect creditless/extras/bonus (NCOP, NCED, PV, CM, TRAILER, MENU, SPECIAL)
  const bonusMatch = withoutExt.match(BONUS_TOKEN_RE);
  if (bonusMatch && bonusMatch.index !== undefined) {
    const type = bonusMatch[1].toUpperCase();
    const afterToken = stripReleaseTags(withoutExt.slice(bonusMatch.index + bonusMatch[0].length));
    const dashNum = afterToken.match(/-\s*(\d+(?:\.\d+)?)/);
    const anyNum = afterToken.match(/(\d+(?:\.\d+)?)/);
    const rawNum = dashNum?.[1] || anyNum?.[1] || '1';
    const numVal = parseFloat(rawNum) || 1;
    return {
      num: 900 + numVal,
      label: `${type} ${String(Math.floor(numVal)).padStart(2, '0')}`,
      isBonus: true,
    };
  }

  const cleaned = stripReleaseTags(withoutExt);

  // 2. Regular episodes ending with "- <number> [OVA|END|SP|Recap]"
  const dashMatch = cleaned.match(/-\s*(\d+(?:\.\d+)?)\s*(OVA|END|SP|Recap)?$/i);
  if (dashMatch) {
    const num = parseFloat(dashMatch[1]);
    const suffix = dashMatch[2] ? ` ${dashMatch[2].toUpperCase()}` : '';
    return { num, label: formatEpisodeNum(dashMatch[1], num, suffix) };
  }

  // 3. Explicit episode markers: "S01E04", "Ep 04", "Episode 04", "E04" (word-bounded so "One Piece 1080" / "Gate 0" never match)
  const epPrefixMatch = cleaned.match(/(?:\b(?:ep|episode|e)|s\d{1,2}e)\s*\.?\s*(\d+(?:\.\d+)?)\b/i);
  if (epPrefixMatch) {
    const num = parseFloat(epPrefixMatch[1]);
    return { num, label: formatEpisodeNum(epPrefixMatch[1], num) };
  }

  // 4. Fallback: last numeric token after stripping resolution/codec tags
  const allNumbers = [...cleaned.matchAll(/(\d+(?:\.\d+)?)/g)];
  if (allNumbers.length > 0) {
    const last = allNumbers[allNumbers.length - 1][1];
    const num = parseFloat(last);
    return { num, label: formatEpisodeNum(last, num) };
  }

  return { num: 0, label: cleaned || withoutExt };
}

export function getMainEpisodes(files: EpisodeFile[]): EpisodeFile[] {
  const main = files.filter((f) => !f.isBonus);
  return main.length > 0 ? main : files;
}

export function isInsideDir(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function sortAndDisambiguateEpisodes(results: EpisodeFile[]): EpisodeFile[] {
  results.sort((a, b) => {
    if (Boolean(a.isBonus) !== Boolean(b.isBonus)) {
      return a.isBonus ? 1 : -1;
    }
    if (a.part !== b.part) {
      return a.part.localeCompare(b.part, undefined, { numeric: true });
    }
    return (
      a.episodeNum - b.episodeNum ||
      a.episodeLabel.localeCompare(b.episodeLabel, undefined, { numeric: true })
    );
  });

  // Disambiguate colliding episode labels across legitimate multi-part folders (e.g. Part 2 restarts at 01)
  const labelCounts = new Map<string, number>();
  for (const ep of results) {
    if (!ep.isBonus) {
      labelCounts.set(ep.episodeLabel, (labelCounts.get(ep.episodeLabel) || 0) + 1);
    }
  }
  const hasCollision = [...labelCounts.values()].some((count) => count > 1);
  if (hasCollision) {
    for (const ep of results) {
      if (ep.part !== 'Main' && !ep.isBonus && (labelCounts.get(ep.episodeLabel) || 0) > 1) {
        const partMatch = ep.part.match(/^(part|season|cour|s|vol|volume|bd-?box)\s*(\d+)/i);
        const cleanPrefix = partMatch ? `P${partMatch[2]}` : 'P';
        ep.episodeLabel = `${cleanPrefix}-${ep.episodeLabel}`;
      }
    }
  }

  // Guarantee unique React keys even if duplicate bonus files exist
  const seenIds = new Map<string, number>();
  for (const ep of results) {
    const baseId = `${ep.part}-${ep.episodeLabel}`;
    const count = seenIds.get(baseId) || 0;
    seenIds.set(baseId, count + 1);
    ep.id = count === 0 ? baseId : `${baseId}-${count + 1}`;
  }

  return results;
}

export function scanAnimeFolderOnDisk(animeDir: string, folderName: string): EpisodeFile[] {
  const targetDir = path.join(animeDir, folderName);
  if (!isInsideDir(animeDir, targetDir) || !fs.existsSync(targetDir)) {
    return [];
  }

  const results: EpisodeFile[] = [];

  function walk(currentDir: string, partLabel: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        const nextPartLabel = LEGIT_PART_RE.test(entry.name.trim())
          ? entry.name.trim()
          : partLabel;
        walk(fullPath, nextPartLabel);
      } else if (VIDEO_EXT_RE.test(entry.name)) {
        const stat = fs.statSync(fullPath);
        const { num, label, isBonus } = parseEpisodeFromFilename(entry.name);
        results.push({
          id: `${partLabel}-${label}`,
          part: partLabel,
          episodeNum: num,
          episodeLabel: label,
          fileName: entry.name,
          fullPath,
          sizeMB: Math.round(stat.size / (1024 * 1024)),
          isBonus,
        });
      }
    }
  }

  walk(targetDir, 'Main');
  return sortAndDisambiguateEpisodes(results);
}
