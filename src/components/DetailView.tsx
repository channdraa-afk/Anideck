import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Film,
  FolderOpen,
  Play,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { TactileButton } from './TactileButton';
import type { SmartNextResult } from './LibraryView';
import {
  formatDiskSize,
  formatTime,
  getBonusEpisodes,
  getMainEpisodes,
  parseSafeInt,
} from '../lib/format';
import type { AnimeEntry, EpisodeFile } from '../types/anime';

interface DetailViewProps {
  anime: AnimeEntry;
  smartNext: SmartNextResult | null;
  bookmarkNote: string;
  setBookmarkNote: (v: string) => void;
  onSaveUpdate: (updated: AnimeEntry, silent?: boolean, forceOverwritePoster?: boolean) => void;
  onUpdateTimestamp: (anime: AnimeEntry, seconds: number, silent?: boolean) => void;
  onPlayMpv: (anime: AnimeEntry, epFile?: EpisodeFile, customStartSeconds?: number) => void;
  onStepEpisode: (anime: AnimeEntry, delta: number) => void;
  onToggleWatched: (epLabel: string) => void;
  onMarkWatchedUpTo: (file: EpisodeFile) => void;
  onAddBookmark: () => void;
  onDeleteBookmark: (bmId: string) => void;
  onPrepareFolder: (anime: AnimeEntry) => void;
  onOpenFolder: (folderName?: string) => void;
  onOpenRematch: (anime: AnimeEntry) => void;
  onOpenComplete: (anime: AnimeEntry) => void;
  onOpenDeleteTarget: (anime: AnimeEntry) => void;
  onOpenDeleteEpisode: (anime: AnimeEntry, file: EpisodeFile) => void;
}

export const DetailView: React.FC<DetailViewProps> = ({
  anime,
  smartNext,
  bookmarkNote,
  setBookmarkNote,
  onSaveUpdate,
  onUpdateTimestamp,
  onPlayMpv,
  onStepEpisode,
  onToggleWatched,
  onMarkWatchedUpTo,
  onAddBookmark,
  onDeleteBookmark,
  onPrepareFolder,
  onOpenFolder,
  onOpenRematch,
  onOpenComplete,
  onOpenDeleteTarget,
  onOpenDeleteEpisode,
}) => {
  const [editMin, setEditMin] = useState<string>('0');
  const [editSec, setEditSec] = useState<string>('0');
  const [noteDraft, setNoteDraft] = useState<string>(anime.notes || '');
  const [episodeFilter, setEpisodeFilter] = useState<'all' | 'unwatched'>('all');
  const [showBonus, setShowBonus] = useState<boolean>(false);

  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const [draggingSec, setDraggingSec] = useState<number | null>(null);
  const [hoverTime, setHoverTime] = useState<{ sec: number; pct: number } | null>(null);

  const duration = anime.durationSeconds || 1420;
  const activeSeconds = draggingSec !== null ? draggingSec : anime.currentSeconds || 0;
  const progressPct = Math.min(100, Math.round((activeSeconds / duration) * 100));

  useEffect(() => {
    setEditMin(String(Math.floor((anime.currentSeconds || 0) / 60)));
    setEditSec(String(Math.floor((anime.currentSeconds || 0) % 60)));
  }, [anime.id, anime.currentEpisodeLabel, anime.currentSeconds]);

  useEffect(() => {
    setNoteDraft(anime.notes || '');
  }, [anime.id, anime.notes]);

  const mainEpisodes = useMemo(() => getMainEpisodes(anime.localFiles), [anime.localFiles]);
  const bonusEpisodes = useMemo(() => getBonusEpisodes(anime.localFiles), [anime.localFiles]);

  // Merge local playable episodes with watched episodes whose .mkv files were cleaned off disk
  const displayEpisodes = useMemo(() => {
    const localLabels = new Set(mainEpisodes.map((f) => f.episodeLabel));
    const items: Array<{
      id: string;
      episodeLabel: string;
      episodeNum: number;
      part: string;
      file: EpisodeFile | null;
    }> = mainEpisodes.map((f) => ({
      id: f.id,
      episodeLabel: f.episodeLabel,
      episodeNum: f.episodeNum,
      part: f.part,
      file: f,
    }));

    const bonusLabelRe = /^(NCOP|NCED|PV|CM|TRAILER|MENU|SPECIAL)\b/i;
    for (const label of anime.watchedEpisodes) {
      if (localLabels.has(label) || bonusLabelRe.test(label)) continue;
      const numMatch = label.match(/(\d+(?:\.\d+)?)/);
      items.push({
        id: `archived-${label}`,
        episodeLabel: label,
        episodeNum: numMatch ? parseFloat(numMatch[1]) : 0,
        part: 'Main',
        file: null,
      });
    }

    items.sort(
      (a, b) =>
        a.episodeNum - b.episodeNum ||
        a.episodeLabel.localeCompare(b.episodeLabel, undefined, { numeric: true })
    );
    return items;
  }, [mainEpisodes, anime.watchedEpisodes]);

  const unwatchedCount = useMemo(
    () => displayEpisodes.filter((ep) => !anime.watchedEpisodes.includes(ep.episodeLabel)).length,
    [displayEpisodes, anime.watchedEpisodes]
  );

  const watchedMainCount = displayEpisodes.length - unwatchedCount;
  const allEpisodesWatched =
    displayEpisodes.length > 0 &&
    unwatchedCount === 0 &&
    (!anime.totalEpisodes || watchedMainCount >= anime.totalEpisodes);

  const visibleEpisodes = useMemo(() => {
    if (episodeFilter === 'unwatched') {
      return displayEpisodes.filter((ep) => !anime.watchedEpisodes.includes(ep.episodeLabel));
    }
    return displayEpisodes;
  }, [displayEpisodes, episodeFilter, anime.watchedEpisodes]);

  const ratioFromClientX = (clientX: number): number => {
    const el = scrubberRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handleScrubberPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingSec(Math.round(ratioFromClientX(e.clientX) * duration));
  };

  const handleScrubberPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = ratioFromClientX(e.clientX);
    const sec = Math.round(ratio * duration);
    setHoverTime({ sec, pct: Math.round(ratio * 100) });
    if (draggingSec !== null) setDraggingSec(sec);
  };

  const handleScrubberPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSec === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalSec = Math.round(ratioFromClientX(e.clientX) * duration);
    setDraggingSec(null);
    onUpdateTimestamp(anime, finalSec);
  };

  const handleManualTimeSave = () => {
    const m = parseSafeInt(editMin, 0, 240);
    const s = parseSafeInt(editSec, 0, 59);
    onUpdateTimestamp(anime, m * 60 + s);
  };

  const handleSaveNotes = () => {
    const trimmed = noteDraft.trim();
    if (trimmed === (anime.notes || '').trim()) return;
    onSaveUpdate({ ...anime, notes: trimmed }, true);
  };

  return (
    <main key={`detail-${anime.id}`} className="animate-page-enter">
      {/* BAND 1: FULL-BLEED ATMOSPHERIC SERIES HERO (NAKED, ZERO OUTER BOX) */}
      <section className="relative w-full pt-24 pb-10 overflow-hidden">
        {anime.posterUrl && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="billboard-breathe w-full h-full">
              <img
                src={anime.posterUrl}
                alt=""
                aria-hidden="true"
                className="animate-billboard-settle w-full h-full object-cover object-center blur-3xl saturate-125"
              />
            </div>
            <div className="billboard-fade-left absolute inset-0" />
            <div className="billboard-fade-bottom absolute inset-0" />
          </div>
        )}

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 flex flex-col md:flex-row gap-8 md:gap-12 items-start">
          {/* Upright Poster Anchor */}
          <div className="shrink-0 space-y-3 mx-auto md:mx-0">
            <div className="animate-hero-rise group relative w-44 sm:w-52 aspect-[2/3] rounded-lg overflow-hidden bg-[#1D1D1D] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)]">
              {anime.posterUrl ? (
                <img
                  src={anime.posterUrl}
                  alt={anime.title}
                  className="poster-img-zoom w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                  <Film className="w-10 h-10 text-[#525252] mb-2" />
                  <span className="font-black text-xs text-[#D4D4D4]">{anime.title}</span>
                </div>
              )}
              <div aria-hidden="true" className="poster-sheen" />
            </div>
            <div className="flex items-center justify-center md:justify-start gap-4 text-[11px] font-bold text-[#9E9E9E]">
              <button
                onClick={() => onOpenRematch(anime)}
                className="inline-flex items-center gap-1 hover:text-white cursor-pointer transition-colors duration-150"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Change Poster</span>
              </button>
              {anime.folderName && (
                <button
                  onClick={() => onOpenFolder(anime.folderName)}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer transition-colors duration-150"
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>Open Folder</span>
                </button>
              )}
            </div>
          </div>

          {/* Series Metadata & Primary Actions */}
          <div className="flex-1 min-w-0 space-y-5 w-full">
            <div
              style={{ animationDelay: '40ms' }}
              className="animate-hero-rise flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-extrabold text-[#B3B3B3] tabular-nums"
            >
              {(anime.personalRating || anime.score) && (
                <span className="inline-flex items-center gap-1 text-white">
                  <Star className="w-3.5 h-3.5 fill-white text-white" />
                  {anime.personalRating ? `${anime.personalRating}/10` : anime.score}
                </span>
              )}
              {anime.studio && (
                <>
                  <span className="text-white/25">/</span>
                  <span>{anime.studio}</span>
                </>
              )}
              {anime.genres && anime.genres.length > 0 && (
                <>
                  <span className="text-white/25">/</span>
                  <span>{anime.genres.join(' · ')}</span>
                </>
              )}
              {anime.hasLocalFiles && (
                <>
                  <span className="text-white/25">/</span>
                  <span className="text-[#E5E5E5]">{formatDiskSize(anime.totalDiskMB)} local</span>
                </>
              )}
            </div>

            <h1
              style={{ animationDelay: '90ms' }}
              className="animate-hero-rise text-3xl sm:text-5xl font-black text-white tracking-[-0.03em] leading-[1.05]"
            >
              {anime.title}
            </h1>

            {/* Underline Status Bar */}
            <div
              style={{ animationDelay: '130ms' }}
              className="animate-hero-rise flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-3"
            >
              <div className="flex flex-wrap items-center gap-5">
                {(
                  [
                    { id: 'watching', label: 'Watching' },
                    { id: 'completed', label: 'Watched' },
                    { id: 'plan', label: 'Watchlist' },
                    { id: 'on_hold', label: 'On Hold' },
                  ] as const
                ).map((st) => {
                  const active = anime.status === st.id;
                  return (
                    <button
                      key={st.id}
                      onClick={() =>
                        onSaveUpdate({
                          ...anime,
                          status: st.id,
                          lastWatchedAt: new Date().toISOString(),
                        })
                      }
                      className={`relative pb-3 -mb-[13px] text-xs font-extrabold cursor-pointer transition-colors duration-150 ${
                        active ? 'text-white' : 'text-[#9E9E9E] hover:text-[#E5E5E5]'
                      }`}
                    >
                      {st.label}
                      {active && (
                        <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E50914] rounded-full" />
                      )}
                    </button>
                  );
                })}
              </div>

              {anime.status !== 'completed' && (
                <button
                  onClick={() => onOpenComplete(anime)}
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors duration-150 ${
                    allEpisodesWatched
                      ? 'px-3 py-1 rounded-full bg-[#E50914] hover:bg-[#F40612] text-white'
                      : 'text-[#D4D4D4] hover:text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{allEpisodesWatched ? 'All Watched · Mark Completed' : 'Mark Watched'}</span>
                </button>
              )}
            </div>

            {/* Primary Play Row */}
            <div
              style={{ animationDelay: '170ms' }}
              className="animate-hero-rise flex flex-wrap items-center justify-between gap-3 pt-1"
            >
              <div className="flex flex-wrap items-center gap-3">
                {anime.hasLocalFiles ? (
                  <>
                    {smartNext && smartNext.file ? (
                      <>
                        <TactileButton
                          variant="amber"
                          size="lg"
                          onClick={() => onPlayMpv(anime, smartNext.file, 0)}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Play Next: Ep {smartNext.episodeLabel}</span>
                        </TactileButton>
                        <TactileButton
                          variant="white"
                          size="lg"
                          onClick={() => onPlayMpv(anime)}
                        >
                          <span>
                            Resume {anime.currentEpisodeLabel} ({formatTime(anime.currentSeconds)})
                          </span>
                        </TactileButton>
                      </>
                    ) : (
                      <TactileButton
                        variant="amber"
                        size="lg"
                        onClick={() => onPlayMpv(anime)}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          Play Ep {anime.currentEpisodeLabel} • {formatTime(anime.currentSeconds)}
                        </span>
                      </TactileButton>
                    )}

                    {anime.currentSeconds > 10 && (
                      <TactileButton
                        variant="slate"
                        size="md"
                        onClick={() => onPlayMpv(anime, undefined, 0)}
                      >
                        <span>From 00:00</span>
                      </TactileButton>
                    )}
                  </>
                ) : (
                  <>
                    <TactileButton
                      variant="amber"
                      size="lg"
                      onClick={() => onPrepareFolder(anime)}
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>
                        {anime.folderName ? `Open "${anime.folderName}"` : 'Prepare Folder'}
                      </span>
                    </TactileButton>
                    <TactileButton
                      variant="white"
                      size="lg"
                      onClick={() => onStepEpisode(anime, 1)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>+1 Episode Done</span>
                    </TactileButton>
                  </>
                )}
              </div>

              <TactileButton variant="slate" size="sm" onClick={() => onOpenDeleteTarget(anime)}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Archive / Clean</span>
              </TactileButton>
            </div>

            {/* Inline Naked Note Field */}
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={handleSaveNotes}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              placeholder="Personal note (edition, subtitle, thoughts)..."
              className="w-full max-w-xl py-1.5 bg-transparent border-b border-white/[0.1] focus:border-white/45 text-xs font-bold text-[#C4C4C4] placeholder:text-[#666666] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* BODY CONTENT ON PURE #141414 CANVAS */}
      <div className="max-w-7xl mx-auto px-5 sm:px-10 space-y-10 pb-12">
        {/* BAND 2: NAKED PLAYBACK & DRAGGABLE SCRUBBER DECK */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 border-y border-white/[0.08] py-6">
          <div className="md:col-span-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#737373]">
                Current Position
              </span>
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-3xl font-black text-white">
                  Ep {anime.currentEpisodeLabel}
                </span>
                <span className="text-sm font-bold text-[#737373]">
                  / {anime.totalEpisodes || '?'}
                </span>
              </div>
              <p className="text-[11px] font-bold text-[#9E9E9E] tabular-nums">
                {anime.watchedEpisodes.length} watched
                {anime.totalEpisodes ? ` · ${Math.max(0, anime.totalEpisodes - anime.watchedEpisodes.length)} left` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <TactileButton
                variant="emerald"
                size="sm"
                onClick={() => onStepEpisode(anime, -1)}
                title="Previous Episode"
              >
                <ChevronLeft className="w-4 h-4" />
              </TactileButton>
              <TactileButton
                variant="white"
                size="sm"
                onClick={() => onStepEpisode(anime, 1)}
                title="Next Episode (+1)"
              >
                <ChevronRight className="w-4 h-4" />
              </TactileButton>
            </div>
          </div>

          <div className="md:col-span-7 space-y-3 md:border-l md:border-white/[0.08] md:pl-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-black text-white">{formatTime(activeSeconds)}</span>
                <span className="text-xs font-bold text-[#737373]">
                  / {formatTime(duration)} · {progressPct}%
                </span>
              </div>

              <div className="flex items-center gap-1.5 tabular-nums">
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={editMin}
                  onChange={(e) => setEditMin(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleManualTimeSave()}
                  className="w-11 py-1 text-center font-extrabold text-xs bg-transparent border-b border-white/20 focus:border-white text-white focus:outline-none"
                  title="Minutes"
                />
                <span className="font-black text-[#737373]">:</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={editSec}
                  onChange={(e) => setEditSec(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleManualTimeSave()}
                  className="w-11 py-1 text-center font-extrabold text-xs bg-transparent border-b border-white/20 focus:border-white text-white focus:outline-none"
                  title="Seconds"
                />
                <button
                  onClick={handleManualTimeSave}
                  className="ml-1 px-2.5 py-1 rounded text-[11px] font-black text-[#E5E5E5] hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  Set
                </button>
              </div>
            </div>

            {/* Naked 3px Crimson Drag Scrubber */}
            <div
              ref={scrubberRef}
              onPointerDown={handleScrubberPointerDown}
              onPointerMove={handleScrubberPointerMove}
              onPointerUp={handleScrubberPointerUp}
              onPointerLeave={() => {
                if (draggingSec === null) setHoverTime(null);
              }}
              className="group relative w-full py-2 cursor-pointer flex items-center touch-none select-none"
              title="Click or drag anywhere on the timeline to seek"
            >
              {hoverTime && (
                <span
                  style={{ left: `${Math.min(95, Math.max(5, hoverTime.pct))}%` }}
                  className="pointer-events-none absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded bg-white text-[#141414] text-[10px] font-black tabular-nums shadow"
                >
                  {formatTime(hoverTime.sec)}
                </span>
              )}
              <div className="relative w-full h-[3px] group-hover:h-[4px] bg-white/15 rounded-full flex items-center">
                <div
                  className="relative h-full bg-[#E50914] rounded-full flex items-center justify-end"
                  style={{ width: `${Math.max(1.5, progressPct)}%` }}
                >
                  <span className="w-3 h-3 rounded-full bg-[#E50914] shadow-md transition-transform duration-150 scale-75 group-hover:scale-110 translate-x-1.5" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 text-[11px] font-bold text-[#9E9E9E]">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => onUpdateTimestamp(anime, 0)}
                  className="hover:text-white cursor-pointer"
                >
                  Reset 00:00
                </button>
                <button
                  onClick={() => onUpdateTimestamp(anime, (anime.currentSeconds || 0) + 85)}
                  className="hover:text-white cursor-pointer"
                >
                  +85s Skip OP
                </button>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <Bookmark className="w-3 h-3 text-[#9E9E9E] shrink-0" />
                <input
                  type="text"
                  value={bookmarkNote}
                  onChange={(e) => setBookmarkNote(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && onAddBookmark()}
                  placeholder="Save scene label..."
                  className="w-32 sm:w-44 bg-transparent border-b border-white/15 focus:border-white text-[11px] font-bold text-[#E5E5E5] placeholder:text-[#666666] focus:outline-none"
                />
                <button
                  onClick={onAddBookmark}
                  className="inline-flex items-center gap-1 text-white hover:text-[#E50914] font-extrabold cursor-pointer shrink-0 transition-colors duration-150"
                >
                  <Plus className="w-3 h-3" />
                  <span>Pin</span>
                </button>
              </div>
            </div>

            {anime.bookmarks && anime.bookmarks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {anime.bookmarks.map((bm) => {
                  const epFile = anime.localFiles?.find((f) => f.episodeLabel === bm.episodeLabel);
                  return (
                    <span
                      key={bm.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-white/[0.06] text-[11px] font-bold"
                    >
                      <button
                        onClick={() => {
                          if (epFile) onPlayMpv(anime, epFile, bm.seconds);
                          else
                            onSaveUpdate({
                              ...anime,
                              currentEpisodeLabel: bm.episodeLabel,
                              currentSeconds: bm.seconds,
                            });
                        }}
                        className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                      >
                        <span className="text-[#E50914] font-black tabular-nums">
                          {bm.episodeLabel} · {formatTime(bm.seconds)}
                        </span>
                        <span className="text-[#D4D4D4]">{bm.label}</span>
                      </button>
                      <button
                        onClick={() => onDeleteBookmark(bm.id)}
                        className="text-[#737373] hover:text-white cursor-pointer"
                        aria-label="Delete bookmark"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* BAND 3: ANIDECK SIGNATURE — EPISODE MARATHON STRIP (01..38 AT A GLANCE) */}
        {displayEpisodes.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-[#737373]">
              <span>Marathon Map</span>
              <span className="tabular-nums text-[#9E9E9E]">
                {mainEpisodes.length} on disk · {displayEpisodes.length - mainEpisodes.length} cleaned
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {displayEpisodes.map((ep) => {
                const isCurrent = ep.episodeLabel === anime.currentEpisodeLabel;
                const isWatched = anime.watchedEpisodes.includes(ep.episodeLabel);
                const onDisk = Boolean(ep.file);

                return (
                  <button
                    key={`map-${ep.id}`}
                    onClick={() => {
                      if (ep.file) onPlayMpv(anime, ep.file);
                      else onToggleWatched(ep.episodeLabel);
                    }}
                    title={
                      onDisk
                        ? `Play Episode ${ep.episodeLabel}`
                        : `Episode ${ep.episodeLabel} (Watched • Cleaned)`
                    }
                    className={`min-w-[36px] h-8 px-1.5 rounded text-[11px] font-extrabold tabular-nums cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 ${
                      isCurrent
                        ? 'bg-white text-[#141414] ring-2 ring-[#E50914]'
                        : isWatched
                          ? onDisk
                            ? 'bg-white/20 text-white hover:bg-white/30'
                            : 'bg-white/[0.06] text-[#9E9E9E] hover:bg-white/[0.12]'
                          : 'bg-transparent text-[#D4D4D4] border border-white/15 hover:border-white hover:text-white'
                    }`}
                  >
                    {ep.episodeLabel}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* BAND 4: OPEN HAIRLINE EPISODE LIST */}
        {displayEpisodes.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="flex items-baseline gap-3">
                <h3 className="text-lg font-black text-white">
                  Episodes ({displayEpisodes.length})
                </h3>
                <span className="text-xs font-bold text-[#737373]">
                  {mainEpisodes.length > 0
                    ? 'Click any row to launch in MPV'
                    : 'Local video files cleaned — watch record preserved'}
                </span>
              </div>

              {anime.watchedEpisodes.length > 0 && unwatchedCount > 0 && (
                <div className="flex items-center gap-5 text-xs font-extrabold">
                  <button
                    onClick={() => setEpisodeFilter('all')}
                    className={`relative pb-3 -mb-[13px] cursor-pointer ${
                      episodeFilter === 'all' ? 'text-white' : 'text-[#9E9E9E] hover:text-white'
                    }`}
                  >
                    All ({displayEpisodes.length})
                    {episodeFilter === 'all' && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E50914]" />
                    )}
                  </button>
                  <button
                    onClick={() => setEpisodeFilter('unwatched')}
                    className={`relative pb-3 -mb-[13px] cursor-pointer ${
                      episodeFilter === 'unwatched'
                        ? 'text-white'
                        : 'text-[#9E9E9E] hover:text-white'
                    }`}
                  >
                    Unwatched ({unwatchedCount})
                    {episodeFilter === 'unwatched' && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E50914]" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="divide-y divide-white/[0.06]">
              {visibleEpisodes.map((ep, idx) => {
                const file = ep.file;
                const isArchived = !file;
                const isCurrent = ep.episodeLabel === anime.currentEpisodeLabel;
                const isWatched = anime.watchedEpisodes.includes(ep.episodeLabel);
                const epProg = anime.episodeProgress?.[ep.episodeLabel];
                const savedSec = isCurrent ? anime.currentSeconds : epProg?.seconds || 0;
                const epDur = epProg?.duration || anime.durationSeconds || 1420;
                const epPct = Math.min(100, Math.round((savedSec / epDur) * 100));

                return (
                  <div
                    key={ep.id}
                    style={{ animationDelay: `${Math.min(idx * 18, 280)}ms` }}
                    onClick={file ? () => onPlayMpv(anime, file) : undefined}
                    className={`animate-card-wave relative flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 py-3.5 px-3 transition-colors duration-150 ${
                      isArchived
                        ? 'opacity-65 hover:opacity-90'
                        : `episode-row-spring group cursor-pointer hover:bg-white/[0.045] ${
                            isCurrent ? 'bg-white/[0.05]' : ''
                          }`
                    }`}
                  >
                    {/* Anideck Crimson Left Bar on Current Episode */}
                    {isCurrent && (
                      <span className="absolute left-0 top-2 bottom-2 w-[2px] bg-[#E50914] rounded-full" />
                    )}

                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatched(ep.episodeLabel);
                        }}
                        title="Toggle episode watched"
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors duration-150 ${
                          isWatched
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : isCurrent
                              ? 'border border-[#E50914] text-[#E50914]'
                              : 'border border-white/20 text-[#9E9E9E] hover:border-white hover:text-white'
                        }`}
                      >
                        {isWatched ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : (
                          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                        )}
                      </button>

                      <span
                        className={`w-14 text-sm font-black tabular-nums shrink-0 ${
                          isCurrent ? 'text-white' : isArchived ? 'text-[#9E9E9E]' : 'text-[#E5E5E5]'
                        }`}
                      >
                        Ep {ep.episodeLabel}
                      </span>

                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                        {ep.part !== 'Main' && (
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#9E9E9E]">
                            {ep.part}
                          </span>
                        )}
                        {file ? (
                          <span className="text-[#9E9E9E] tabular-nums">
                            {file.sizeMB} MB ·{' '}
                            {isWatched
                              ? 'Watched'
                              : savedSec > 5
                                ? `Stopped ${formatTime(savedSec)}`
                                : 'Unwatched'}
                          </span>
                        ) : (
                          <span className="text-[#737373]">Watched · Video cleaned</span>
                        )}
                        {isCurrent && (
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#E50914]">
                            Current
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Thin Inline Progress Bar */}
                    <div className="hidden sm:block w-24 h-[2px] bg-white/10 rounded-full overflow-hidden shrink-0">
                      <div
                        className={`h-full rounded-full ${
                          isWatched ? 'bg-white/60' : 'bg-[#E50914]'
                        }`}
                        style={{
                          width: `${isWatched ? 100 : savedSec > 5 ? Math.max(6, epPct) : 0}%`,
                        }}
                      />
                    </div>

                    {file ? (
                      <div
                        className="flex items-center gap-1 shrink-0 opacity-75 group-hover:opacity-100 transition-opacity duration-150"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => onMarkWatchedUpTo(file)}
                          title={`Mark Episodes 01 to ${file.episodeLabel} as watched`}
                          className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenDeleteEpisode(anime, file)}
                          title={`Delete Ep ${file.episodeLabel} .mkv (${file.sizeMB} MB)`}
                          className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onPlayMpv(anime, file)}
                          className={`ml-1 px-3 py-1.5 rounded text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                            isCurrent
                              ? 'bg-white text-[#141414] hover:bg-[#E5E5E5]'
                              : 'bg-white/10 text-white hover:bg-white hover:text-[#141414]'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Play</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#737373] shrink-0">
                        Cleaned
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BAND 5: COLLAPSIBLE EXTRAS & BONUS */}
        {anime.hasLocalFiles && bonusEpisodes.length > 0 && (
          <section className="pt-2 space-y-3 border-t border-white/[0.06]">
            <button
              onClick={() => setShowBonus((v) => !v)}
              className="pt-4 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[#9E9E9E] hover:text-white cursor-pointer"
            >
              <ChevronRight
                className={`w-4 h-4 text-[#E50914] transition-transform duration-200 ${
                  showBonus ? 'rotate-90' : ''
                }`}
              />
              <span>Extras &amp; Bonus ({bonusEpisodes.length})</span>
            </button>

            {showBonus && (
              <div className="divide-y divide-white/[0.06]">
                {bonusEpisodes.map((file) => (
                  <div
                    key={file.id}
                    onClick={() => onPlayMpv(anime, file)}
                    className="episode-row-spring flex items-center justify-between gap-4 py-3 px-3 hover:bg-white/[0.04] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#E50914] shrink-0">
                        Bonus
                      </span>
                      <span className="text-sm font-extrabold text-[#F2F2F2] truncate">
                        {file.episodeLabel}
                      </span>
                      <span className="text-xs font-bold text-[#737373] tabular-nums">
                        {file.sizeMB} MB
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onOpenDeleteEpisode(anime, file)}
                        title={`Delete ${file.fileName} (${file.sizeMB} MB)`}
                        className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <TactileButton
                        variant="emerald"
                        size="sm"
                        onClick={() => onPlayMpv(anime, file)}
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </TactileButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
};
