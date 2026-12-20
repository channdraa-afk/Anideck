import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  FolderOpen,
  Play,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Trophy,
  Tv,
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

  // Smooth pointer-drag scrubber state (commits to API once on pointerUp)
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
    const sec = Math.round(ratioFromClientX(e.clientX) * duration);
    setDraggingSec(sec);
  };

  const handleScrubberPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = ratioFromClientX(e.clientX);
    const sec = Math.round(ratio * duration);
    setHoverTime({ sec, pct: Math.round(ratio * 100) });
    if (draggingSec !== null) {
      setDraggingSec(sec);
    }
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
    <main
      key={`detail-${anime.id}`}
      className="animate-page-enter max-w-6xl mx-auto px-4 sm:px-6 pt-7 space-y-6"
    >
      {/* BAND 1: FLAT EDITORIAL SERIES HERO */}
      <section className="bg-[#242724] rounded-3xl border border-[#757D6F]/35 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Poster & Actions */}
          <div className="lg:col-span-3 flex flex-col items-center sm:items-start gap-2.5">
            <div className="relative w-48 sm:w-full max-w-[220px] aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl ring-2 ring-[#EEEAD7]/20 bg-[#181A18]">
              {anime.posterUrl ? (
                <img
                  src={anime.posterUrl}
                  alt={anime.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                  <Film className="w-12 h-12 text-[#757D6F] mb-2" />
                  <span className="font-black text-sm text-[#EEEAD7]">{anime.title}</span>
                </div>
              )}
            </div>

            <div className="w-48 sm:w-full max-w-[220px] flex items-center gap-2">
              <button
                onClick={() => onOpenRematch(anime)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#181A18] hover:bg-[#2E322E] border border-[#757D6F]/35 text-xs font-extrabold text-[#EEEAD7] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#8FA882]" />
                <span>Poster</span>
              </button>
              {anime.folderName && (
                <button
                  onClick={() => onOpenFolder(anime.folderName)}
                  className="px-3 py-2 rounded-xl bg-[#181A18] hover:bg-[#2E322E] border border-[#757D6F]/35 text-xs font-extrabold text-[#EEEAD7] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
                  title={`Open anime/${anime.folderName} in Explorer`}
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#8FA882]" />
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Metadata, Status, Primary Play & Inline Notes */}
          <div className="lg:col-span-9 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#757D6F]/25 pb-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {(anime.personalRating || anime.score) && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EEEAD7] text-[#181A18] text-xs font-black flex items-center gap-1 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#181A18] text-[#181A18]" />
                      {anime.personalRating ? `${anime.personalRating}/10` : anime.score}
                    </span>
                  )}
                  {anime.studio && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#181A18] border border-[#757D6F]/35 text-[#EEEAD7] text-xs font-extrabold">
                      {anime.studio}
                    </span>
                  )}
                  {anime.genres?.map((g) => (
                    <span
                      key={g}
                      className="px-2.5 py-0.5 rounded-full bg-[#181A18] text-[#EEEAD7]/75 text-xs font-bold"
                    >
                      {g}
                    </span>
                  ))}
                  {anime.hasLocalFiles && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#8FA882]/20 text-[#8FA882] text-xs font-extrabold tabular-nums">
                      {formatDiskSize(anime.totalDiskMB)} on Disk
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-4xl font-black text-[#EEEAD7] tracking-tight">
                  {anime.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 rounded-xl bg-[#181A18] border border-[#757D6F]/30">
                  {(
                    [
                      { id: 'watching', label: 'Watching' },
                      { id: 'completed', label: 'Watched' },
                      { id: 'plan', label: 'Watchlist' },
                      { id: 'on_hold', label: 'On Hold' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      onClick={() =>
                        onSaveUpdate({
                          ...anime,
                          status: st.id,
                          lastWatchedAt: new Date().toISOString(),
                        })
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition-transform active:scale-95 ${
                        anime.status === st.id
                          ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                          : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {anime.status !== 'completed' && (
                  <TactileButton
                    variant="amber"
                    size="sm"
                    onClick={() => onOpenComplete(anime)}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Mark Watched</span>
                  </TactileButton>
                )}
              </div>
            </div>

            {/* Primary Play & Archive Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                          <Play className="w-5 h-5 fill-current" />
                          <span>Play Next: Ep {smartNext.episodeLabel}</span>
                        </TactileButton>
                        <TactileButton
                          variant="white"
                          size="md"
                          onClick={() => onPlayMpv(anime)}
                        >
                          <span>
                            Resume Ep {anime.currentEpisodeLabel} (
                            {formatTime(anime.currentSeconds)})
                          </span>
                        </TactileButton>
                      </>
                    ) : (
                      <TactileButton
                        variant="amber"
                        size="lg"
                        onClick={() => onPlayMpv(anime)}
                      >
                        <Play className="w-5 h-5 fill-current" />
                        <span>
                          Play in MPV (Ep {anime.currentEpisodeLabel} •{' '}
                          {formatTime(anime.currentSeconds)})
                        </span>
                      </TactileButton>
                    )}

                    {anime.currentSeconds > 10 && (
                      <TactileButton
                        variant="slate"
                        size="md"
                        onClick={() => onPlayMpv(anime, undefined, 0)}
                      >
                        <span>Start from 00:00</span>
                      </TactileButton>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <TactileButton
                      variant="amber"
                      size="md"
                      onClick={() => onPrepareFolder(anime)}
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>
                        {anime.folderName
                          ? `Open Folder "${anime.folderName}"`
                          : 'Prepare Folder in anime/'}
                      </span>
                    </TactileButton>

                    <TactileButton
                      variant="emerald"
                      size="md"
                      onClick={() => onStepEpisode(anime, 1)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>+1 Episode Done</span>
                    </TactileButton>
                  </div>
                )}
              </div>

              <TactileButton
                variant="slate"
                size="sm"
                onClick={() => onOpenDeleteTarget(anime)}
              >
                <Trash2 className="w-4 h-4 text-[#EEEAD7]" />
                <span>Archive / Delete...</span>
              </TactileButton>
            </div>

            {/* Inline Editable Notes (zero extra modal needed!) */}
            <div className="pt-1">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onBlur={handleSaveNotes}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Add a personal note (quality, subtitle, thoughts)..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#181A18]/80 border border-[#757D6F]/25 focus:border-[#8FA882] text-xs font-bold text-[#EEEAD7]/85 placeholder:text-[#EEEAD7]/40 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* BAND 2: PROGRESS & DRAGGABLE TIMELINE STRIP (FLAT ON #181A18 CANVAS) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-[#242724] border border-[#757D6F]/30 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-[#EEEAD7]/70 flex items-center gap-1.5">
              <Tv className="w-4 h-4 text-[#8FA882]" />
              Episode Progress
            </span>
            <span className="px-2 py-0.5 rounded bg-[#8FA882]/20 text-xs font-extrabold text-[#8FA882] tabular-nums">
              {anime.watchedEpisodes.length} / {anime.totalEpisodes || '?'} Done
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-3xl sm:text-4xl font-black text-[#EEEAD7]">
                Ep {anime.currentEpisodeLabel}
              </span>
              <span className="text-sm font-extrabold text-[#EEEAD7]/60">
                of {anime.totalEpisodes || '?'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <TactileButton
                variant="slate"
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
        </div>

        {/* Interactive Pointer-Draggable Timeline Scrubber */}
        <div className="p-5 rounded-2xl bg-[#242724] border border-[#757D6F]/30 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-[#EEEAD7]/70 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#8FA882]" />
              Saved Timestamp
            </span>
            <span className="px-2 py-0.5 rounded bg-[#8FA882] text-xs font-extrabold text-[#181A18] tabular-nums">
              {progressPct}%
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-3xl sm:text-4xl font-black text-[#EEEAD7]">
                {formatTime(activeSeconds)}
              </span>
              <span className="text-sm font-extrabold text-[#EEEAD7]/60">
                / {formatTime(duration)}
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
                className="w-12 px-2 py-1 text-center font-black text-sm rounded-xl bg-[#181A18] border border-[#757D6F]/40 text-[#EEEAD7]"
                title="Minutes"
              />
              <span className="font-black text-[#EEEAD7]/60">:</span>
              <input
                type="number"
                min={0}
                max={59}
                value={editSec}
                onChange={(e) => setEditSec(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleManualTimeSave()}
                className="w-12 px-2 py-1 text-center font-black text-sm rounded-xl bg-[#181A18] border border-[#757D6F]/40 text-[#EEEAD7]"
                title="Seconds"
              />
              <TactileButton variant="amber" size="sm" onClick={handleManualTimeSave}>
                Set
              </TactileButton>
            </div>
          </div>

          <div className="space-y-2">
            <div
              ref={scrubberRef}
              onPointerDown={handleScrubberPointerDown}
              onPointerMove={handleScrubberPointerMove}
              onPointerUp={handleScrubberPointerUp}
              onPointerLeave={() => {
                if (draggingSec === null) setHoverTime(null);
              }}
              className="group relative w-full h-3.5 rounded-full bg-[#121412] border border-[#757D6F]/30 cursor-pointer flex items-center touch-none select-none"
              title="Click or drag anywhere on the timeline to seek"
            >
              {hoverTime && (
                <span
                  style={{ left: `${Math.min(94, Math.max(6, hoverTime.pct))}%` }}
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[#EEEAD7] text-[#181A18] text-[10px] font-black tabular-nums shadow"
                >
                  {formatTime(hoverTime.sec)}
                </span>
              )}
              <div
                className="relative h-full bg-[#8FA882] rounded-full flex items-center justify-end"
                style={{ width: `${Math.max(3, progressPct)}%` }}
              >
                <span className="w-4 h-4 rounded-full bg-[#EEEAD7] border-2 border-[#181A18] shadow-md transition-transform duration-150 group-hover:scale-125 translate-x-1.5" />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#EEEAD7]/70">
              <button
                onClick={() => onUpdateTimestamp(anime, 0)}
                className="hover:text-[#EEEAD7] cursor-pointer"
              >
                Reset 00:00
              </button>
              <button
                onClick={() => onUpdateTimestamp(anime, (anime.currentSeconds || 0) + 85)}
                className="hover:text-[#8FA882] cursor-pointer"
              >
                +85s (Skip OP)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 3: SCENE BOOKMARKS STRIP */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[#242724] border border-[#757D6F]/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#8FA882]" />
            <h4 className="text-xs font-black uppercase tracking-wider text-[#EEEAD7]">
              Scene Bookmarks
            </h4>
          </div>
          <div className="flex items-center gap-2 flex-1 sm:flex-initial max-w-md">
            <input
              type="text"
              value={bookmarkNote}
              onChange={(e) => setBookmarkNote(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onAddBookmark()}
              placeholder={`Label for Ep ${anime.currentEpisodeLabel} at ${formatTime(anime.currentSeconds)}...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-[#181A18] border border-[#757D6F]/40 text-xs font-bold text-[#EEEAD7] placeholder:text-[#EEEAD7]/45 focus:outline-none focus:border-[#8FA882]"
            />
            <TactileButton variant="amber" size="sm" onClick={onAddBookmark}>
              <Plus className="w-3.5 h-3.5" />
              <span>Save Scene</span>
            </TactileButton>
          </div>
        </div>

        {anime.bookmarks && anime.bookmarks.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {anime.bookmarks.map((bm) => {
              const epFile = anime.localFiles?.find((f) => f.episodeLabel === bm.episodeLabel);
              return (
                <div
                  key={bm.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#181A18] border border-[#757D6F]/35 text-xs font-bold"
                >
                  <button
                    onClick={() => {
                      if (epFile) {
                        onPlayMpv(anime, epFile, bm.seconds);
                      } else {
                        onSaveUpdate({
                          ...anime,
                          currentEpisodeLabel: bm.episodeLabel,
                          currentSeconds: bm.seconds,
                        });
                      }
                    }}
                    className="flex items-center gap-1.5 text-left hover:opacity-85 cursor-pointer"
                  >
                    <Play className="w-3 h-3 text-[#8FA882] fill-current" />
                    <span className="font-black text-[#8FA882] tabular-nums">
                      Ep {bm.episodeLabel} • {formatTime(bm.seconds)}
                    </span>
                    <span className="text-[#EEEAD7]/75">— {bm.label}</span>
                  </button>
                  <button
                    onClick={() => onDeleteBookmark(bm.id)}
                    className="text-[#EEEAD7]/50 hover:text-[#EEEAD7] cursor-pointer"
                    aria-label="Delete bookmark"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* BAND 4: CLICKABLE MAIN EPISODES GRID (INCLUDES CLEANED WATCHED HISTORY) */}
      {displayEpisodes.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-black text-[#EEEAD7]">
                  Episodes ({displayEpisodes.length})
                </h3>
                {mainEpisodes.length > 0 && mainEpisodes.length < displayEpisodes.length && (
                  <span className="px-2 py-0.5 rounded-md bg-[#242724] border border-[#757D6F]/30 text-[11px] font-extrabold text-[#8FA882] tabular-nums">
                    {mainEpisodes.length} on disk • {displayEpisodes.length - mainEpisodes.length}{' '}
                    cleaned
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-[#EEEAD7]/65">
                {mainEpisodes.length > 0
                  ? 'Click any available episode card to launch in MPV from your last timestamp.'
                  : 'All local .mkv videos were cleaned — your watched episode record stays preserved.'}
              </p>
            </div>

            {anime.watchedEpisodes.length > 0 && unwatchedCount > 0 && (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#242724] border border-[#757D6F]/30 text-xs font-extrabold">
                <button
                  onClick={() => setEpisodeFilter('all')}
                  className={`px-3 py-1 rounded-lg cursor-pointer ${
                    episodeFilter === 'all'
                      ? 'bg-[#EEEAD7] text-[#181A18]'
                      : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                  }`}
                >
                  All ({displayEpisodes.length})
                </button>
                <button
                  onClick={() => setEpisodeFilter('unwatched')}
                  className={`px-3 py-1 rounded-lg cursor-pointer ${
                    episodeFilter === 'unwatched'
                      ? 'bg-[#EEEAD7] text-[#181A18]'
                      : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                  }`}
                >
                  Unwatched ({unwatchedCount})
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                  style={{ animationDelay: `${Math.min(idx * 20, 320)}ms` }}
                  onClick={file ? () => onPlayMpv(anime, file) : undefined}
                  className={`animate-card-wave rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    isArchived
                      ? 'bg-[#1D201D] border-[#757D6F]/20 opacity-80'
                      : isCurrent
                        ? 'episode-card-spring group cursor-pointer bg-[#242724] text-[#EEEAD7] border-[#8FA882] shadow-lg'
                        : isWatched
                          ? 'episode-card-spring group cursor-pointer bg-[#202320] border-[#757D6F]/25 hover:border-[#8FA882]/60 opacity-85 hover:opacity-100'
                          : 'episode-card-spring group cursor-pointer bg-[#242724] border-[#757D6F]/30 hover:border-[#8FA882]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatched(ep.episodeLabel);
                        }}
                        title="Toggle episode watched"
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black cursor-pointer tabular-nums ${
                          isWatched
                            ? 'bg-[#8FA882] text-[#181A18]'
                            : isCurrent
                              ? 'bg-[#EEEAD7] text-[#181A18]'
                              : 'bg-[#181A18] text-[#EEEAD7] border border-[#757D6F]/30'
                        }`}
                      >
                        {isWatched ? (
                          <Check className="w-5 h-5 stroke-[3]" />
                        ) : (
                          <span className="text-sm">{ep.episodeLabel}</span>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-sm font-black ${
                              isArchived
                                ? 'text-[#EEEAD7]/85'
                                : 'text-[#EEEAD7] group-hover:text-[#8FA882]'
                            }`}
                          >
                            Episode {ep.episodeLabel}
                          </span>
                          {ep.part !== 'Main' && (
                            <span
                              className="px-1.5 py-0.2 rounded bg-[#181A18] border border-[#757D6F]/35 text-[10px] font-extrabold text-[#8FA882] max-w-[80px] truncate"
                              title={ep.part}
                            >
                              {ep.part}
                            </span>
                          )}
                          {isArchived && (
                            <span className="px-1.5 py-0.2 rounded bg-[#8FA882]/15 border border-[#8FA882]/30 text-[10px] font-extrabold text-[#8FA882]">
                              Cleaned
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-bold truncate text-[#EEEAD7]/70">
                          {file ? (
                            <>
                              {file.sizeMB} MB •{' '}
                              {savedSec > 5
                                ? `Stopped at ${formatTime(savedSec)}`
                                : isWatched
                                  ? 'Watched'
                                  : 'Unwatched'}
                            </>
                          ) : (
                            'Watched • Video cleaned'
                          )}
                        </p>
                      </div>
                    </div>

                    {file && (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => onMarkWatchedUpTo(file)}
                          title={`Mark Episodes 01 to ${file.episodeLabel} as watched`}
                          className="p-1.5 rounded-lg bg-[#181A18] hover:bg-[#757D6F] text-[#EEEAD7]/80 hover:text-[#EEEAD7] cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => onOpenDeleteEpisode(anime, file)}
                          title={`Delete Ep ${file.episodeLabel} .mkv file (${file.sizeMB} MB)`}
                          className="p-1.5 rounded-lg bg-[#181A18] hover:bg-[#EEEAD7] text-[#EEEAD7]/80 hover:text-[#181A18] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <TactileButton
                          variant={isCurrent ? 'amber' : 'white'}
                          size="sm"
                          onClick={() => onPlayMpv(anime, file)}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </TactileButton>
                      </div>
                    )}
                  </div>

                  <div className="w-full h-1.5 rounded-full overflow-hidden bg-[#181A18]">
                    <div
                      className={`h-full rounded-full ${
                        isWatched ? 'bg-[#8FA882]' : 'bg-[#EEEAD7]'
                      }`}
                      style={{
                        width: `${isWatched ? 100 : savedSec > 5 ? Math.max(6, epPct) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* BAND 5: SEPARATED EXTRAS & BONUS SHELF (NCOP / NCED / PV) */}
      {anime.hasLocalFiles && bonusEpisodes.length > 0 && (
        <section className="pt-2 space-y-3">
          <button
            onClick={() => setShowBonus((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#EEEAD7]/70 hover:text-[#EEEAD7] cursor-pointer"
          >
            <ChevronRight
              className={`w-4 h-4 text-[#8FA882] transition-transform duration-200 ${
                showBonus ? 'rotate-90' : ''
              }`}
            />
            <span>Extras &amp; Bonus ({bonusEpisodes.length})</span>
          </button>

          {showBonus && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {bonusEpisodes.map((file) => (
                <div
                  key={file.id}
                  onClick={() => onPlayMpv(anime, file)}
                  className="episode-card-spring rounded-2xl bg-[#202320] border border-[#757D6F]/25 hover:border-[#8FA882] p-3.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2 py-1 rounded-lg bg-[#181A18] border border-[#757D6F]/30 text-[10px] font-black text-[#8FA882] shrink-0">
                      BONUS
                    </span>
                    <div className="min-w-0">
                      <span className="text-sm font-black text-[#EEEAD7] block truncate">
                        {file.episodeLabel}
                      </span>
                      <span className="text-[11px] font-bold text-[#EEEAD7]/60">
                        {file.sizeMB} MB
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onOpenDeleteEpisode(anime, file)}
                      title={`Delete ${file.fileName} (${file.sizeMB} MB)`}
                      className="p-1.5 rounded-lg bg-[#181A18] hover:bg-[#EEEAD7] text-[#EEEAD7]/70 hover:text-[#181A18] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <TactileButton
                      variant="slate"
                      size="sm"
                      onClick={() => onPlayMpv(anime, file)}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </TactileButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
