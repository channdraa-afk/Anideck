import React from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  HardDrive,
  Minus,
  Plus,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { TactileButton } from './TactileButton';
import { formatDiskSize, parseSafeInt } from '../lib/format';
import type { AnimeEntry, EpisodeFile, JikanAnimeItem } from '../types/anime';

interface ModalsProps {
  showAddModal: boolean;
  rematchingAnime: AnimeEntry | null;
  onCloseAddModal: () => void;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  jikanResults: JikanAnimeItem[];
  searchingMal: boolean;
  newStatus: 'watching' | 'completed' | 'plan';
  setNewStatus: (s: 'watching' | 'completed' | 'plan') => void;
  newEp: number;
  setNewEp: React.Dispatch<React.SetStateAction<number>>;
  newMin: number;
  setNewMin: (n: number) => void;
  newRating: number;
  setNewRating: React.Dispatch<React.SetStateAction<number>>;
  newNotes: string;
  setNewNotes: (v: string) => void;
  onSearchMal: (e: React.FormEvent) => void;
  onAddManual: () => void;
  onAddFromJikan: (item: JikanAnimeItem) => void;
  checkDuplicate: (title: string, malId?: number) => AnimeEntry | undefined;

  deletingTarget: AnimeEntry | null;
  onCloseDeleteTarget: () => void;
  onArchiveAndCleanVideos: (
    anime: AnimeEntry,
    mode: 'all' | 'watched_only' | 'single',
    epFile?: EpisodeFile,
    ratingOverride?: number,
    reviewOverride?: string
  ) => void;
  onConfirmPermanentDelete: (anime: AnimeEntry) => void;

  deletingEpisode: { anime: AnimeEntry; file: EpisodeFile } | null;
  onCloseDeleteEpisode: () => void;

  completingAnime: AnimeEntry | null;
  onCloseCompleteModal: () => void;
  completeRating: number;
  setCompleteRating: React.Dispatch<React.SetStateAction<number>>;
  completeReview: string;
  setCompleteReview: (v: string) => void;
  deleteFilesOnComplete: boolean;
  setDeleteFilesOnComplete: React.Dispatch<React.SetStateAction<boolean>>;
  onConfirmComplete: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  showAddModal,
  rematchingAnime,
  onCloseAddModal,
  searchQuery,
  setSearchQuery,
  jikanResults,
  searchingMal,
  newStatus,
  setNewStatus,
  newEp,
  setNewEp,
  newMin,
  setNewMin,
  newRating,
  setNewRating,
  newNotes,
  setNewNotes,
  onSearchMal,
  onAddManual,
  onAddFromJikan,
  checkDuplicate,
  deletingTarget,
  onCloseDeleteTarget,
  onArchiveAndCleanVideos,
  onConfirmPermanentDelete,
  deletingEpisode,
  onCloseDeleteEpisode,
  completingAnime,
  onCloseCompleteModal,
  completeRating,
  setCompleteRating,
  completeReview,
  setCompleteReview,
  deleteFilesOnComplete,
  setDeleteFilesOnComplete,
  onConfirmComplete,
}) => {
  return (
    <>
      {/* MODAL 1: ADD ANIME / CHANGE POSTER */}
      {(showAddModal || rematchingAnime) && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={onCloseAddModal}
          className="animate-backdrop-fade fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#181818] text-[#F2F2F2] w-full max-w-xl rounded-xl border border-white/[0.08] shadow-[0_32px_80px_-12px_rgba(0,0,0,0.9)] p-6 max-h-[88vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="text-lg font-black text-white">
                  {rematchingAnime
                    ? `Change Poster — ${rematchingAnime.title}`
                    : 'Add Anime'}
                </h3>
                <p className="text-xs font-bold text-[#9E9E9E] mt-0.5">
                  {rematchingAnime
                    ? 'Select a cover below to cache it offline.'
                    : 'For local .mkv videos, drop the folder inside anime/ and hit Sync.'}
                </p>
              </div>
              <button
                onClick={onCloseAddModal}
                className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!rematchingAnime && (
              <div className="space-y-4">
                <div className="flex items-center gap-6 border-b border-white/[0.08] pb-2.5">
                  {(
                    [
                      { id: 'plan', label: 'Watchlist' },
                      { id: 'watching', label: 'Watching' },
                      { id: 'completed', label: 'Watched' },
                    ] as const
                  ).map((st) => {
                    const active = newStatus === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setNewStatus(st.id)}
                        className={`relative pb-2.5 -mb-[11px] text-xs font-extrabold cursor-pointer ${
                          active ? 'text-white' : 'text-[#9E9E9E] hover:text-white'
                        }`}
                      >
                        {st.label}
                        {active && (
                          <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E50914]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {newStatus === 'watching' && (
                  <div className="flex items-center justify-between gap-4 py-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#9E9E9E]">Episode</span>
                      <button
                        type="button"
                        onClick={() => setNewEp((p) => Math.max(1, p - 1))}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-black text-sm text-white tabular-nums">
                        {newEp}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNewEp((p) => p + 1)}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#9E9E9E]">Minute</span>
                      <input
                        type="number"
                        min={0}
                        max={240}
                        value={newMin}
                        onChange={(e) => setNewMin(parseSafeInt(e.target.value, 0, 240))}
                        className="w-14 py-1 text-center bg-transparent border-b border-white/20 focus:border-white text-white text-sm font-black focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {newStatus === 'completed' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#9E9E9E]">Score</span>
                      <button
                        type="button"
                        onClick={() => setNewRating((p) => Math.max(1, p - 1))}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-10 text-center font-black text-sm text-white tabular-nums">
                        {newRating}/10
                      </span>
                      <button
                        type="button"
                        onClick={() => setNewRating((p) => Math.min(10, p + 1))}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      placeholder="Short note..."
                      className="flex-1 min-w-[160px] py-1 bg-transparent border-b border-white/20 focus:border-white text-white placeholder:text-[#666666] text-xs font-bold focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <form onSubmit={onSearchMal} className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#737373] absolute left-0 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search anime title..."
                  className="w-full pl-6 pr-2 py-2 bg-transparent border-b border-white/25 focus:border-white text-sm font-extrabold text-white placeholder:text-[#666666] focus:outline-none"
                  autoFocus
                />
              </div>
              {!rematchingAnime && searchQuery.trim() && (
                <TactileButton type="button" variant="white" size="sm" onClick={onAddManual}>
                  Save Manual
                </TactileButton>
              )}
            </form>

            {searchingMal && (
              <p className="text-xs font-bold text-[#9E9E9E] text-center py-2">Searching...</p>
            )}

            {jikanResults.length > 0 && (
              <div className="divide-y divide-white/[0.06]">
                {jikanResults.map((item, idx) => {
                  const canonicalTitle = item.title_english || item.title;
                  const existing = !rematchingAnime
                    ? checkDuplicate(canonicalTitle, item.mal_id)
                    : undefined;

                  return (
                    <div
                      key={item.mal_id}
                      style={{ animationDelay: `${idx * 40}ms` }}
                      className="animate-card-wave py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={item.images?.jpg?.image_url}
                          alt={item.title}
                          className="w-11 h-16 object-cover rounded bg-[#242424] shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-white truncate">
                            {canonicalTitle}
                          </h4>
                          <p className="text-xs font-bold text-[#9E9E9E] truncate tabular-nums">
                            {item.studios?.[0]?.name || 'Anime'} · {item.episodes || '?'} Eps ·{' '}
                            {item.score || '-'}
                          </p>
                          {existing && (
                            <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[#E50914]">
                              <AlertTriangle className="w-3 h-3" />
                              In library
                            </span>
                          )}
                        </div>
                      </div>

                      <TactileButton
                        variant={existing ? 'white' : 'amber'}
                        size="sm"
                        onClick={() => onAddFromJikan(item)}
                      >
                        {rematchingAnime ? 'Use Poster' : existing ? 'Open' : '+ Add'}
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: UNIFIED ARCHIVE / DELETE MODAL */}
      {deletingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={onCloseDeleteTarget}
          className="animate-backdrop-fade fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#181818] text-[#F2F2F2] w-full max-w-md rounded-xl border border-white/[0.08] shadow-[0_32px_80px_-12px_rgba(0,0,0,0.9)] p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-3">
                {deletingTarget.posterUrl && (
                  <img
                    src={deletingTarget.posterUrl}
                    alt={deletingTarget.title}
                    className="w-10 h-14 rounded object-cover bg-[#242424]"
                  />
                )}
                <div>
                  <h3 className="text-base font-black text-white">{deletingTarget.title}</h3>
                  <p className="text-xs font-bold text-[#9E9E9E]">
                    Clean video files or remove entry
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseDeleteTarget}
                className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-white/[0.07]">
              <button
                onClick={() => onArchiveAndCleanVideos(deletingTarget, 'all')}
                className="w-full py-3.5 px-2 hover:bg-white/[0.05] text-left flex items-center justify-between gap-3 cursor-pointer transition-colors duration-150 rounded"
              >
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-white">
                    Recommended · Poster &amp; History Kept
                  </span>
                  <h4 className="text-sm font-black text-white mt-0.5">
                    Move to Watched {deletingTarget.hasLocalFiles ? '& Clean .MKV' : ''}
                  </h4>
                  <p className="text-xs font-bold text-[#9E9E9E] mt-0.5">
                    {deletingTarget.hasLocalFiles
                      ? `Frees ${formatDiskSize(deletingTarget.totalDiskMB)} while keeping poster & episode record.`
                      : 'Moves this series to Watched so its poster stays saved.'}
                  </p>
                </div>
                <Archive className="w-5 h-5 text-white shrink-0" />
              </button>

              {deletingTarget.hasLocalFiles && deletingTarget.watchedEpisodes.length > 0 && (
                <button
                  onClick={() => onArchiveAndCleanVideos(deletingTarget, 'watched_only')}
                  className="w-full py-3.5 px-2 hover:bg-white/[0.05] text-left flex items-center justify-between gap-3 cursor-pointer transition-colors duration-150 rounded"
                >
                  <div>
                    <h4 className="text-sm font-extrabold text-[#E5E5E5]">
                      Clean Watched Episodes Only ({deletingTarget.watchedEpisodes.length})
                    </h4>
                    <p className="text-xs font-bold text-[#9E9E9E] mt-0.5">
                      Deletes finished .mkv files; keeps unwatched episodes.
                    </p>
                  </div>
                  <HardDrive className="w-4 h-4 text-[#9E9E9E] shrink-0" />
                </button>
              )}

              <button
                onClick={() => onConfirmPermanentDelete(deletingTarget)}
                className="w-full py-3.5 px-2 hover:bg-[#E50914]/15 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors duration-150 rounded"
              >
                <div>
                  <h4 className="text-xs font-black text-[#E50914]">
                    Remove Card Permanently
                  </h4>
                  <p className="text-[11px] font-bold text-[#9E9E9E]">
                    Erases this entry from Anideck memory.
                  </p>
                </div>
                <Trash2 className="w-4 h-4 text-[#E50914] shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: SINGLE EPISODE DELETE MODAL */}
      {deletingEpisode && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={onCloseDeleteEpisode}
          className="animate-backdrop-fade fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#181818] text-[#F2F2F2] w-full max-w-sm rounded-xl border border-white/[0.08] shadow-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-black text-white">
              Clean{' '}
              {deletingEpisode.file.isBonus
                ? deletingEpisode.file.episodeLabel
                : `Episode ${deletingEpisode.file.episodeLabel}`}{' '}
              Video?
            </h3>
            <p className="text-xs font-bold text-[#9E9E9E] break-all">
              Deletes <code className="text-[#E5E5E5]">{deletingEpisode.file.fileName}</code> (
              {deletingEpisode.file.sizeMB} MB) from disk
              {deletingEpisode.file.isBonus
                ? '.'
                : ` and keeps Episode ${deletingEpisode.file.episodeLabel} marked watched.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <TactileButton variant="slate" size="sm" onClick={onCloseDeleteEpisode}>
                Cancel
              </TactileButton>
              <TactileButton
                variant="amber"
                size="sm"
                onClick={() =>
                  onArchiveAndCleanVideos(
                    deletingEpisode.anime,
                    'single',
                    deletingEpisode.file
                  )
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clean ({deletingEpisode.file.sizeMB} MB)</span>
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: MARK COMPLETED MODAL */}
      {completingAnime && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={onCloseCompleteModal}
          className="animate-backdrop-fade fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#181818] text-[#F2F2F2] w-full max-w-md rounded-xl border border-white/[0.08] shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-white" />
                <span>Move to Watched</span>
              </h3>
              <button
                onClick={onCloseCompleteModal}
                className="p-1.5 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#9E9E9E]">
                Personal Score
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCompleteRating((r) => Math.max(1, r - 1))}
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xl font-black text-white tabular-nums w-12 text-center">
                  {completeRating}/10
                </span>
                <button
                  type="button"
                  onClick={() => setCompleteRating((r) => Math.min(10, r + 1))}
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-[#737373] mb-1.5">
                Review / Notes
              </label>
              <textarea
                rows={3}
                value={completeReview}
                onChange={(e) => setCompleteReview(e.target.value)}
                placeholder="Write your thoughts..."
                className="w-full py-2 px-0 bg-transparent border-b border-white/20 focus:border-white font-bold text-sm text-[#F2F2F2] placeholder:text-[#666666] focus:outline-none resize-none"
              />
            </div>

            {completingAnime.hasLocalFiles && (
              <div
                onClick={() => setDeleteFilesOnComplete((prev) => !prev)}
                className="flex items-center justify-between gap-3 py-2 cursor-pointer select-none"
              >
                <div className="text-xs">
                  <span className="font-black text-white block">
                    Also clean .mkv files ({formatDiskSize(completingAnime.totalDiskMB)})
                  </span>
                  <span className="font-bold text-[#9E9E9E]">
                    Poster &amp; episode record stay intact.
                  </span>
                </div>
                <div
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors duration-200 shrink-0 ${
                    deleteFilesOnComplete ? 'bg-[#E50914]' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                      deleteFilesOnComplete ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <TactileButton variant="slate" size="md" onClick={onCloseCompleteModal}>
                Cancel
              </TactileButton>
              <TactileButton variant="amber" size="md" onClick={onConfirmComplete}>
                <Check className="w-4 h-4" />
                <span>Save to Watched</span>
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
