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
          className="animate-backdrop-fade fixed inset-0 z-50 bg-[#0F110F]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#242724] text-[#EEEAD7] w-full max-w-xl rounded-3xl border border-[#757D6F]/45 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.75)] p-6 max-h-[88vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#757D6F]/25 pb-3.5">
              <div>
                <h3 className="text-lg font-black text-[#EEEAD7]">
                  {rematchingAnime
                    ? `Change Poster: ${rematchingAnime.title}`
                    : 'Add Anime to Library'}
                </h3>
                <p className="text-xs font-bold text-[#EEEAD7]/65">
                  {rematchingAnime
                    ? 'Search and click a cover below to save it locally.'
                    : 'For downloaded .mkv videos, drop the folder in anime/ and click Sync.'}
                </p>
              </div>
              <button
                onClick={onCloseAddModal}
                className="p-2 rounded-xl bg-[#181A18] hover:bg-[#2E322E] text-[#EEEAD7] cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!rematchingAnime && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-[#181A18] border border-[#757D6F]/30">
                  {(
                    [
                      { id: 'plan', label: 'Watchlist' },
                      { id: 'watching', label: 'Watching' },
                      { id: 'completed', label: 'Watched' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setNewStatus(st.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-transform active:scale-95 ${
                        newStatus === st.id
                          ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                          : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {newStatus === 'watching' && (
                  <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-[#181A18] border border-[#757D6F]/30">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#EEEAD7]/70">Episode:</span>
                      <button
                        type="button"
                        onClick={() => setNewEp((p) => Math.max(1, p - 1))}
                        className="p-1 rounded-lg bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-black text-sm text-[#EEEAD7] tabular-nums">
                        {newEp}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNewEp((p) => p + 1)}
                        className="p-1 rounded-lg bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#EEEAD7]/70">Minute:</span>
                      <input
                        type="number"
                        min={0}
                        max={240}
                        value={newMin}
                        onChange={(e) => setNewMin(parseSafeInt(e.target.value, 0, 240))}
                        className="w-14 px-2 py-1 text-center rounded-xl bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] text-sm font-black"
                      />
                    </div>
                  </div>
                )}

                {newStatus === 'completed' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#181A18] border border-[#757D6F]/30">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#EEEAD7]/70">Score:</span>
                      <button
                        type="button"
                        onClick={() => setNewRating((p) => Math.max(1, p - 1))}
                        className="p-1 rounded-lg bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-black text-sm text-[#EEEAD7] tabular-nums">
                        {newRating}/10
                      </span>
                      <button
                        type="button"
                        onClick={() => setNewRating((p) => Math.min(10, p + 1))}
                        className="p-1 rounded-lg bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      placeholder="Short review note..."
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] placeholder:text-[#EEEAD7]/45 text-xs font-bold"
                    />
                  </div>
                )}
              </div>
            )}

            <form onSubmit={onSearchMal} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#EEEAD7]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type anime title..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#181A18] border border-[#757D6F]/45 text-sm font-extrabold text-[#EEEAD7] placeholder:text-[#EEEAD7]/45 focus:outline-none focus:border-[#8FA882]"
                  autoFocus
                />
              </div>
              {!rematchingAnime && searchQuery.trim() && (
                <TactileButton type="button" variant="white" size="md" onClick={onAddManual}>
                  Save Title
                </TactileButton>
              )}
            </form>

            {searchingMal && (
              <p className="text-xs font-bold text-[#EEEAD7]/70 text-center py-2">
                Searching poster...
              </p>
            )}

            {jikanResults.length > 0 && (
              <div className="space-y-2">
                {jikanResults.map((item, idx) => {
                  const canonicalTitle = item.title_english || item.title;
                  const existing = !rematchingAnime
                    ? checkDuplicate(canonicalTitle, item.mal_id)
                    : undefined;

                  return (
                    <div
                      key={item.mal_id}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className="animate-card-wave p-3 rounded-2xl bg-[#181A18] border border-[#757D6F]/35 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.images?.jpg?.image_url}
                          alt={item.title}
                          className="w-11 h-16 object-cover rounded-lg bg-[#242724] shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="font-black text-sm text-[#EEEAD7] truncate">
                            {canonicalTitle}
                          </h4>
                          <p className="text-xs font-bold text-[#EEEAD7]/65 truncate tabular-nums">
                            {item.studios?.[0]?.name || 'Anime'} • {item.episodes || '?'} Eps •{' '}
                            {item.score || '-'}
                          </p>
                          {existing && (
                            <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-extrabold text-[#8FA882]">
                              <AlertTriangle className="w-3 h-3" />
                              Already in library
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
          className="animate-backdrop-fade fixed inset-0 z-50 bg-[#0F110F]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#242724] text-[#EEEAD7] w-full max-w-md rounded-3xl border border-[#757D6F]/45 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.75)] p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#757D6F]/25 pb-3">
              <div className="flex items-center gap-3">
                {deletingTarget.posterUrl && (
                  <img
                    src={deletingTarget.posterUrl}
                    alt={deletingTarget.title}
                    className="w-10 h-14 rounded-lg object-cover bg-[#181A18]"
                  />
                )}
                <div>
                  <h3 className="text-base font-black text-[#EEEAD7]">{deletingTarget.title}</h3>
                  <p className="text-xs font-bold text-[#EEEAD7]/65">
                    Choose how you want to clean or remove this series
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseDeleteTarget}
                className="p-1.5 rounded-xl bg-[#181A18] text-[#EEEAD7] cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={() => onArchiveAndCleanVideos(deletingTarget, 'all')}
                className="w-full p-4 rounded-2xl bg-[#181A18] hover:bg-[#8FA882]/15 border-2 border-[#8FA882] text-left flex items-center justify-between gap-3 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#8FA882] text-[10px] font-black uppercase tracking-wider text-[#181A18] mb-1">
                    Recommended • Poster &amp; History Kept
                  </span>
                  <h4 className="text-sm font-black text-[#EEEAD7]">
                    Move to Watched {deletingTarget.hasLocalFiles ? '& Delete .MKV Files' : ''}
                  </h4>
                  <p className="text-xs font-bold text-[#EEEAD7]/70 mt-0.5">
                    {deletingTarget.hasLocalFiles
                      ? `Frees ${formatDiskSize(deletingTarget.totalDiskMB)} of disk space while keeping the poster & card in your Watched tab.`
                      : 'Moves this anime to your Watched (Completed) tab so its poster never disappears.'}
                  </p>
                </div>
                <Archive className="w-5 h-5 text-[#8FA882] shrink-0" />
              </button>

              {deletingTarget.hasLocalFiles && deletingTarget.watchedEpisodes.length > 0 && (
                <button
                  onClick={() => onArchiveAndCleanVideos(deletingTarget, 'watched_only')}
                  className="w-full p-4 rounded-2xl bg-[#181A18] hover:bg-[#2E322E] border border-[#757D6F]/35 text-left flex items-center justify-between gap-3 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <div>
                    <h4 className="text-sm font-black text-[#EEEAD7]">
                      Clean Watched Episodes Only ({deletingTarget.watchedEpisodes.length} Eps)
                    </h4>
                    <p className="text-xs font-bold text-[#EEEAD7]/65 mt-0.5">
                      Deletes .mkv files for episodes you already finished; keeps unwatched episodes.
                    </p>
                  </div>
                  <HardDrive className="w-5 h-5 text-[#8FA882] shrink-0" />
                </button>
              )}

              <button
                onClick={() => onConfirmPermanentDelete(deletingTarget)}
                className="w-full p-3.5 rounded-2xl bg-[#181A18] hover:bg-[#EEEAD7] text-[#EEEAD7] hover:text-[#181A18] border border-[#757D6F]/40 text-left flex items-center justify-between gap-3 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <div>
                  <h4 className="text-xs font-black">Remove Card Permanently from Anideck</h4>
                  <p className="text-[11px] font-bold opacity-70">
                    Completely erases this entry from your library memory.
                  </p>
                </div>
                <Trash2 className="w-4 h-4 shrink-0" />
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
          className="animate-backdrop-fade fixed inset-0 z-50 bg-[#0F110F]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#242724] text-[#EEEAD7] w-full max-w-sm rounded-3xl border border-[#757D6F]/45 shadow-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-black text-[#EEEAD7]">
              Clean {deletingEpisode.file.isBonus ? deletingEpisode.file.episodeLabel : `Episode ${deletingEpisode.file.episodeLabel}`} Video?
            </h3>
            <p className="text-xs font-bold text-[#EEEAD7]/70">
              Deletes <code>{deletingEpisode.file.fileName}</code> ({deletingEpisode.file.sizeMB}{' '}
              MB) from your SSD
              {deletingEpisode.file.isBonus
                ? '.'
                : ` and marks Episode ${deletingEpisode.file.episodeLabel} as watched.`}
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
                <span>Delete .MKV ({deletingEpisode.file.sizeMB} MB)</span>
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
          className="animate-backdrop-fade fixed inset-0 z-50 bg-[#0F110F]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop bg-[#242724] text-[#EEEAD7] w-full max-w-md rounded-3xl border border-[#757D6F]/45 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#EEEAD7] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#8FA882]" />
                <span>Move to Watched</span>
              </h3>
              <button
                onClick={onCloseCompleteModal}
                className="p-1.5 rounded-xl bg-[#181A18] text-[#EEEAD7] cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-[#181A18] border border-[#757D6F]/30">
              <span className="text-xs font-black uppercase text-[#EEEAD7]/75">
                Personal Score
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCompleteRating((r) => Math.max(1, r - 1))}
                  className="p-1.5 rounded-xl bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xl font-black text-[#8FA882] tabular-nums w-12 text-center">
                  {completeRating}/10
                </span>
                <button
                  type="button"
                  onClick={() => setCompleteRating((r) => Math.min(10, r + 1))}
                  className="p-1.5 rounded-xl bg-[#242724] border border-[#757D6F]/40 text-[#EEEAD7] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-[#EEEAD7]/75 mb-1.5">
                Review / Notes
              </label>
              <textarea
                rows={3}
                value={completeReview}
                onChange={(e) => setCompleteReview(e.target.value)}
                placeholder="Write your thoughts..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#181A18] border border-[#757D6F]/40 font-bold text-sm text-[#EEEAD7] placeholder:text-[#EEEAD7]/45 focus:outline-none focus:border-[#8FA882]"
              />
            </div>

            {completingAnime.hasLocalFiles && (
              <div
                onClick={() => setDeleteFilesOnComplete((prev) => !prev)}
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#181A18] border border-[#757D6F]/30 cursor-pointer select-none"
              >
                <div className="text-xs">
                  <span className="font-black text-[#EEEAD7] block">
                    Also delete .mkv files ({formatDiskSize(completingAnime.totalDiskMB)})
                  </span>
                  <span className="font-bold text-[#EEEAD7]/65">
                    Poster &amp; history stay permanently in your Watched tab.
                  </span>
                </div>
                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 shrink-0 ${
                    deleteFilesOnComplete ? 'bg-[#8FA882]' : 'bg-[#242724]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-[#EEEAD7] shadow transition-transform duration-200 ${
                      deleteFilesOnComplete ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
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
