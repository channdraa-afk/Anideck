import assert from 'node:assert/strict';
import path from 'node:path';
import type { EpisodeFile } from '../src/types/anime.ts';
import {
  getMainEpisodes,
  isInsideDir,
  parseEpisodeFromFilename,
  sortAndDisambiguateEpisodes,
} from './episodeParser.ts';
import { deduplicateJikanParts, parseSafeInt } from '../src/lib/format.ts';
import { buildMpvArgs } from './anideckApi.ts';

// 1. Bonus files with multiple numbers must never collide on "01"
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] Sousou no Frieren NCOP BD - 01.mkv'), {
  num: 901,
  label: 'NCOP 01',
  isBonus: true,
});
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] Sousou no Frieren NCOP BD - 02.mkv'), {
  num: 902,
  label: 'NCOP 02',
  isBonus: true,
});
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] Sousou no Frieren NCED BD - 02 (1080p).mkv'), {
  num: 902,
  label: 'NCED 02',
  isBonus: true,
});

// 2. Titles ending with "e" followed by resolution/numbers must not trigger epPrefixMatch
assert.deepEqual(parseEpisodeFromFilename('[Group] One Piece 1080p 01.mkv'), {
  num: 1,
  label: '01',
});
assert.deepEqual(parseEpisodeFromFilename('[Group] Steins Gate 0 05 [1080p].mkv'), {
  num: 5,
  label: '05',
});
assert.deepEqual(parseEpisodeFromFilename('[SubsPlease] Sousou no Frieren - 05 (1080p) [12AB34CD].mkv'), {
  num: 5,
  label: '05',
});
assert.deepEqual(parseEpisodeFromFilename('Frieren S01E04 [1080p HEVC 10bit].mkv'), {
  num: 4,
  label: '04',
});

// 3. Natural float & special episode labels (86 - EIGHTY SIX format)
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] 86 - EIGHTY SIX BD - 11 END.mkv'), {
  num: 11,
  label: '11 END',
});
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] 86 - EIGHTY SIX BD - 11.5 OVA.mkv'), {
  num: 11.5,
  label: '11.5 OVA',
});
assert.deepEqual(parseEpisodeFromFilename('[Kusonime] 86 - EIGHTY SIX BD - 18.5.mkv'), {
  num: 18.5,
  label: '18.5',
});

// 4. Sorting places main episodes before bonus even when bonus is in root ("Main") and episodes are in "Part 1"
const mixed: EpisodeFile[] = [
  { id: '', part: 'Main', episodeNum: 901, episodeLabel: 'NCOP 01', fileName: 'ncop1.mkv', fullPath: '/a/ncop1.mkv', sizeMB: 60, isBonus: true },
  { id: '', part: 'Part 2', episodeNum: 1, episodeLabel: '01', fileName: 'p2e1.mkv', fullPath: '/a/p2/1.mkv', sizeMB: 500 },
  { id: '', part: 'Part 1', episodeNum: 1, episodeLabel: '01', fileName: 'p1e1.mkv', fullPath: '/a/p1/1.mkv', sizeMB: 500 },
];
const sorted = sortAndDisambiguateEpisodes(mixed);
assert.deepEqual(
  sorted.map((e) => e.episodeLabel),
  ['P1-01', 'P2-01', 'NCOP 01']
);
assert.deepEqual(
  getMainEpisodes(sorted).map((e) => e.episodeLabel),
  ['P1-01', 'P2-01']
);

// 5. Path traversal & sibling-prefix containment guards
const base = path.resolve('anime');
assert.equal(isInsideDir(base, path.join(base, '86', 'ep01.mkv')), true);
assert.equal(isInsideDir(base, base), false);
assert.equal(isInsideDir(base, path.resolve('anime_backup', 'ep01.mkv')), false);
assert.equal(isInsideDir(base, path.join(base, '..', 'package.json')), false);

// 6. Jikan deduplication preserves distinct series (FMA vs Brotherhood) & parseSafeInt prevents NaN
const deduped = deduplicateJikanParts([
  { mal_id: 1, title: 'Fullmetal Alchemist' },
  { mal_id: 2, title: 'Fullmetal Alchemist: Brotherhood' },
  { mal_id: 3, title: '86 Part 1' },
  { mal_id: 4, title: '86 Part 2' },
]);
assert.deepEqual(
  deduped.map((i) => i.mal_id),
  [1, 2, 3]
);
assert.equal(parseSafeInt('', 0, 59), 0);
assert.equal(parseSafeInt('abc', 0, 59), 0);
assert.equal(parseSafeInt('95', 0, 59), 59);

// 7. MPV launch args always include fullscreen, focus-on=all, explicit --start, and '--' guard
const startZeroArgs = buildMpvArgs({
  ipcPipe: '\\\\.\\pipe\\test',
  watchLaterDir: 'C:\\wl',
  startSec: 0,
  fullPath: 'C:\\anime\\-weird.mkv',
});
assert.equal(startZeroArgs.includes('--fs'), true);
assert.equal(startZeroArgs.includes('--focus-on=all'), true);
assert.equal(startZeroArgs.includes('--start=0'), true);
assert.equal(startZeroArgs[startZeroArgs.length - 2], '--');
assert.equal(startZeroArgs[startZeroArgs.length - 1], 'C:\\anime\\-weird.mkv');

const resumeArgs = buildMpvArgs({
  ipcPipe: '\\\\.\\pipe\\test',
  watchLaterDir: 'C:\\wl',
  startSec: 125.9,
  fullPath: 'C:\\anime\\ep02.mkv',
});
assert.equal(resumeArgs.includes('--start=125'), true);

console.log('PASS: episodeParser, path guards, format & MPV arg assertions passed (22 checks).');
