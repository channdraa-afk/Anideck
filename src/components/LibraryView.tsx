import React from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  List,
  Play,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { TactileButton } from './TactileButton';
import { formatDiskSize, formatTime, getMainEpisodes } from '../lib/format';
import type { AnimeEntry, EpisodeFile } from '../types/anime';

export interface SmartNextResult {
  episodeNum: number;
  episodeLabel: string;
  file: EpisodeFile;
}

interface CollectorStats {
  totalWatchedEps: number;
  hoursWatched: number;
  avgScore: string;
  totalDiskMB: number;
  totalFiles: number;
}

interface TabCounts {
  all: number;
  watching: number;
  completed: number;
  plan: number;
  on_hold: number;
}

interface LibraryViewProps {
  heroAnime: AnimeEntry | null;
  collectorStats: CollectorStats;
  tabCounts: TabCounts;
  filteredAnimes: AnimeEntry[];
  loading: boolean;
  activeTab: 'all' | 'watching' | 'completed' | 'plan' | 'on_hold';
  setActiveTab: (tab: 'all' | 'watching' | 'completed' | 'plan' | 'on_hold') => void;
  viewMode: 'grid' | 'table';
  setViewMode: (mode: 'grid' | 'table') => void;
  catalogSearch: string;
  setCatalogSearch: (q: string) => void;
  sortBy: 'recent' | 'score' | 'title' | 'disk';
  setSortBy: (s: 'recent' | 'score' | 'title' | 'disk') => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectAnime: (id: string) => void;
  onPlayMpv: (anime: AnimeEntry, epFile?: EpisodeFile, customStartSeconds?: number) => void;
  onSmartPlay: (anime: AnimeEntry) => void;
  getSmartNextEpisode: (anime: AnimeEntry) => SmartNextResult | null;
  onStepEpisode: (anime: AnimeEntry, delta: number, e?: React.MouseEvent) => void;
  onPrepareFolder: (anime: AnimeEntry) => void;
  onRequestDelete: (anime: AnimeEntry) => void;
  onExportBackup: () => void;
  onTriggerImport: () => void;
}

function getSeriesProgressPct(anime: AnimeEntry): number {
  if (anime.status === 'completed') return 100;
  const total = anime.totalEpisodes || getMainEpisodes(anime.localFiles).length || 0;
  if (total > 0 && anime.watchedEpisodes.length > 0) {
    return Math.min(100, Math.round((anime.watchedEpisodes.length / total) * 100));
  }
  const dur = anime.durationSeconds || 1420;
  if (anime.currentSeconds > 0) {
    return Math.min(100, Math.max(4, Math.round((anime.currentSeconds / dur) * 100)));
  }
  return 0;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  heroAnime,
  collectorStats,
  tabCounts,
  filteredAnimes,
  loading,
  activeTab,
  setActiveTab,
  viewMode,
  setViewMode,
  catalogSearch,
  setCatalogSearch,
  sortBy,
  setSortBy,
  searchInputRef,
  onSelectAnime,
  onPlayMpv,
  onSmartPlay,
  getSmartNextEpisode,
  onStepEpisode,
  onPrepareFolder,
  onRequestDelete,
  onExportBackup,
  onTriggerImport,
}) => {
  return (
    <main
      key="home-screen"
      className="animate-page-enter max-w-6xl mx-auto px-4 sm:px-6 pt-7 space-y-9"
    >
      {/* 1. STUDIO SLATE SPOTLIGHT STAGE ("CONTINUE WATCHING") */}
      {heroAnime && (
        <section className="rounded-3xl bg-gradient-to-br from-[#282C28] via-[#222522] to-[#1A1C1A] text-[#EEEAD7] border border-[#757D6F]/35 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.55)] p-6 sm:p-8">
          <div className="flex flex-col md:flex-row items-center gap-6 sm:gap-8">
            <div
              onClick={() => onSelectAnime(heroAnime.id)}
              className="poster-card-spring relative w-36 sm:w-44 aspect-[2/3] rounded-2xl overflow-hidden bg-[#121412] ring-2 ring-[#EEEAD7]/20 shadow-2xl shrink-0 cursor-pointer group"
            >
              {heroAnime.posterUrl ? (
                <img
                  src={heroAnime.posterUrl}
                  alt={heroAnime.title}
                  className="poster-img-zoom w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Film className="w-10 h-10 text-[#757D6F]" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8FA882] text-[#181A18] text-[11px] font-black uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#181A18]" />
                  {heroAnime.status === 'watching' ? 'Continue Watching' : 'Featured Series'}
                </span>

                {heroAnime.score && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEEAD7] text-[#181A18] text-[11px] font-black tabular-nums">
                    <Star className="w-3 h-3 fill-[#181A18] text-[#181A18]" />
                    {heroAnime.score}
                  </span>
                )}

                {heroAnime.studio && (
                  <span className="px-2.5 py-1 rounded-full bg-[#181A18] border border-[#757D6F]/35 text-[#EEEAD7]/85 text-[11px] font-bold">
                    {heroAnime.studio}
                  </span>
                )}

                {heroAnime.hasLocalFiles && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#757D6F]/30 border border-[#8FA882]/40 text-[#EEEAD7] text-[11px] font-extrabold tabular-nums">
                    <HardDrive className="w-3 h-3 text-[#8FA882]" />
                    {getMainEpisodes(heroAnime.localFiles).length} Episodes •{' '}
                    {formatDiskSize(heroAnime.totalDiskMB)}
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-2xl sm:text-4xl font-black text-[#EEEAD7] tracking-tight">
                  {heroAnime.title}
                </h1>
                {heroAnime.genres && heroAnime.genres.length > 0 && (
                  <p className="text-xs font-bold text-[#EEEAD7]/65 mt-1">
                    {heroAnime.genres.join(' • ')}
                  </p>
                )}
              </div>

              {/* Episode Progress Bar */}
              <div className="max-w-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
                  <span className="text-[#EEEAD7]">
                    Episode {heroAnime.currentEpisodeLabel}{' '}
                    <span className="text-[#EEEAD7]/60">
                      of {heroAnime.totalEpisodes || '?'}
                    </span>
                  </span>
                  <span className="text-[#8FA882] bg-[#181A18] px-2 py-0.5 rounded-md border border-[#757D6F]/30">
                    {formatTime(heroAnime.currentSeconds)} /{' '}
                    {formatTime(heroAnime.durationSeconds || 1420)}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#121412] border border-[#757D6F]/25 overflow-hidden">
                  <div
                    className="animate-bar-fill h-full bg-[#8FA882] rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          heroAnime.currentSeconds > 0 ? 4 : 0,
                          Math.round(
                            (heroAnime.currentSeconds / (heroAnime.durationSeconds || 1420)) * 100
                          )
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
                {heroAnime.hasLocalFiles ? (
                  (() => {
                    const smartNext = getSmartNextEpisode(heroAnime);
                    if (smartNext && smartNext.file) {
                      return (
                        <>
                          <TactileButton
                            variant="amber"
                            size="md"
                            onClick={() => onPlayMpv(heroAnime, smartNext.file, 0)}
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Play Next: Ep {smartNext.episodeLabel}</span>
                          </TactileButton>
                          <TactileButton
                            variant="white"
                            size="md"
                            onClick={() => onPlayMpv(heroAnime)}
                          >
                            <span>
                              Resume Ep {heroAnime.currentEpisodeLabel} (
                              {formatTime(heroAnime.currentSeconds)})
                            </span>
                          </TactileButton>
                        </>
                      );
                    }
                    return (
                      <TactileButton
                        variant="amber"
                        size="md"
                        onClick={() => onPlayMpv(heroAnime)}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {heroAnime.currentSeconds > 5 ? 'Resume' : 'Play'} Ep{' '}
                          {heroAnime.currentEpisodeLabel}
                          {heroAnime.currentSeconds > 5
                            ? ` • ${formatTime(heroAnime.currentSeconds)}`
                            : ''}
                        </span>
                      </TactileButton>
                    );
                  })()
                ) : (
                  <TactileButton
                    variant="amber"
                    size="md"
                    onClick={() => onPrepareFolder(heroAnime)}
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Prepare Folder in anime/</span>
                  </TactileButton>
                )}

                <TactileButton
                  variant="white"
                  size="md"
                  onClick={() => onSelectAnime(heroAnime.id)}
                >
                  <span>Open Episodes</span>
                  <ChevronRight className="w-4 h-4" />
                </TactileButton>

                <TactileButton
                  variant="emerald"
                  size="md"
                  onClick={() => onStepEpisode(heroAnime, 1)}
                >
                  <Check className="w-4 h-4" />
                  <span>+1 Ep</span>
                </TactileButton>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. MINIMALIST SUMMARY BAR */}
      <section className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-2xl bg-[#242724] border border-[#757D6F]/30 shadow-md">
        <div className="flex flex-wrap items-center gap-6 text-xs font-extrabold">
          <div className="flex items-center gap-2">
            <span className="text-[#EEEAD7]/60">Watch Time:</span>
            <span className="text-[#EEEAD7] font-black tabular-nums">
              {collectorStats.hoursWatched} hrs ({collectorStats.totalWatchedEps} eps)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#EEEAD7]/60">Avg Score:</span>
            <span className="text-[#EEEAD7] font-black tabular-nums">
              {collectorStats.avgScore} / 10
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#EEEAD7]/60">Local Disk:</span>
            <span className="px-2 py-0.5 rounded-md bg-[#8FA882]/20 text-[#8FA882] font-black tabular-nums">
              {formatDiskSize(collectorStats.totalDiskMB)} ({collectorStats.totalFiles} files)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onExportBackup}
            className="px-3 py-1.5 rounded-xl bg-[#181A18] hover:bg-[#2F332F] border border-[#757D6F]/30 text-xs font-extrabold text-[#EEEAD7] flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-[#8FA882]" />
            <span>Backup</span>
          </button>
          <button
            onClick={onTriggerImport}
            className="px-3 py-1.5 rounded-xl bg-[#181A18] hover:bg-[#2F332F] border border-[#757D6F]/30 text-xs font-extrabold text-[#EEEAD7] flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          >
            <Upload className="w-3.5 h-3.5 text-[#8FA882]" />
            <span>Restore</span>
          </button>
        </div>
      </section>

      {/* 3. LIBRARY NAVIGATION & POSTER GALLERY */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#242724] border border-[#757D6F]/30">
            {(
              [
                { id: 'all', label: 'All', count: tabCounts.all },
                { id: 'watching', label: 'Watching', count: tabCounts.watching },
                { id: 'completed', label: 'Watched', count: tabCounts.completed },
                { id: 'plan', label: 'Watchlist', count: tabCounts.plan },
                { id: 'on_hold', label: 'On Hold', count: tabCounts.on_hold },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    transition: 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                      : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-black tabular-nums ${
                      active
                        ? 'bg-[#181A18] text-[#EEEAD7]'
                        : 'bg-[#181A18] text-[#EEEAD7]/70'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#EEEAD7]/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter library... (/)"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#242724] border border-[#757D6F]/35 text-xs font-bold text-[#EEEAD7] placeholder:text-[#EEEAD7]/45 focus:outline-none focus:border-[#8FA882]"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#242724] border border-[#757D6F]/30 text-[11px] font-extrabold">
              {(
                [
                  { id: 'recent', label: 'Recent' },
                  { id: 'score', label: 'Score' },
                  { id: 'disk', label: 'Size' },
                  { id: 'title', label: 'A-Z' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSortBy(s.id)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                    sortBy === s.id
                      ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                      : 'text-[#EEEAD7]/70 hover:text-[#EEEAD7]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[#242724] border border-[#757D6F]/30">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                    : 'text-[#EEEAD7]/70'
                }`}
                title="Poster Grid"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[#EEEAD7] text-[#181A18] shadow-sm'
                    : 'text-[#EEEAD7]/70'
                }`}
                title="Compact Table"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-16 text-center font-extrabold text-[#EEEAD7]/70">
            Loading library...
          </div>
        ) : filteredAnimes.length === 0 ? (
          <div className="animate-page-enter bg-[#242724] rounded-3xl border border-[#757D6F]/35 p-12 text-center space-y-3">
            <Film className="w-10 h-10 text-[#8FA882] mx-auto" />
            <p className="text-base font-black text-[#EEEAD7]">No anime in this tab yet</p>
            <p className="text-xs font-bold text-[#EEEAD7]/65 max-w-md mx-auto">
              Drop an anime video folder into <code>Anideck/anime/</code> and click{' '}
              <strong>Sync</strong>, or click <strong>Add Anime</strong> to add a title to your
              Watchlist.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          /* STAGGERED WAVE POSTER GALLERY */
          <div
            key={`grid-${activeTab}-${sortBy}`}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5"
          >
            {filteredAnimes.map((anime, index) => {
              const seriesPct = getSeriesProgressPct(anime);
              const nextUp = getSmartNextEpisode(anime);

              return (
                <div
                  key={anime.id}
                  style={{ animationDelay: `${index * 55}ms` }}
                  onClick={() => {
                    onSelectAnime(anime.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="animate-card-wave poster-card-spring group bg-[#242724] rounded-2xl border border-[#757D6F]/30 hover:border-[#8FA882] overflow-hidden cursor-pointer flex flex-col justify-between shadow-[0_12px_28px_-8px_rgba(0,0,0,0.45)]"
                >
                  <div className="relative aspect-[2/3] w-full bg-[#121412] overflow-hidden">
                    {anime.posterUrl ? (
                      <img
                        src={anime.posterUrl}
                        alt={anime.title}
                        className="poster-img-zoom w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                        <Film className="w-10 h-10 text-[#757D6F] mb-2" />
                        <span className="text-xs font-black text-[#EEEAD7]">{anime.title}</span>
                      </div>
                    )}

                    {(anime.personalRating || anime.score) && (
                      <div className="absolute top-2.5 left-2.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#181A18]/90 backdrop-blur-md border border-[#EEEAD7]/20 text-[#EEEAD7] text-[11px] font-black tabular-nums">
                          <Star className="w-3 h-3 fill-[#8FA882] text-[#8FA882]" />
                          {anime.personalRating ? `${anime.personalRating}/10` : anime.score}
                        </span>
                      </div>
                    )}

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDelete(anime);
                      }}
                      className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    >
                      <button
                        className="p-1.5 rounded-lg bg-[#181A18]/90 hover:bg-[#EEEAD7] text-[#EEEAD7] hover:text-[#181A18] border border-[#EEEAD7]/20 cursor-pointer shadow"
                        title="Move to Watched (Keep Poster) or Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center gap-1.5 bg-[#181A18]/95 backdrop-blur-md border border-[#757D6F]/40 p-1.5 rounded-xl"
                    >
                      {anime.hasLocalFiles ? (
                        <button
                          onClick={() => onSmartPlay(anime)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-[#8FA882] hover:bg-[#9DB590] text-[#181A18] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{nextUp ? `Next Ep ${nextUp.episodeLabel}` : 'Play'}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onSelectAnime(anime.id)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-[#EEEAD7] text-[#181A18] text-[11px] font-extrabold cursor-pointer"
                        >
                          Details
                        </button>
                      )}

                      {anime.status !== 'completed' && (
                        <button
                          onClick={(e) => onStepEpisode(anime, 1, e)}
                          className="py-1.5 px-2.5 rounded-lg bg-[#242724] hover:bg-[#757D6F] text-[#EEEAD7] text-[11px] font-black cursor-pointer tabular-nums"
                        >
                          +1 Ep
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Minimalist Card Footer with Series Progress */}
                  <div className="p-3.5 space-y-2 bg-[#242724]">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            anime.status === 'completed'
                              ? 'bg-[#8FA882]/20 text-[#8FA882]'
                              : anime.status === 'watching'
                                ? 'bg-[#EEEAD7] text-[#181A18]'
                                : 'bg-[#181A18] text-[#EEEAD7]/75'
                          }`}
                        >
                          {anime.status === 'completed'
                            ? 'Watched'
                            : anime.status === 'watching'
                              ? `Ep ${anime.currentEpisodeLabel} / ${anime.totalEpisodes || '?'}`
                              : anime.status === 'on_hold'
                                ? 'On Hold'
                                : 'Watchlist'}
                        </span>
                        <span className="text-[11px] font-extrabold text-[#EEEAD7]/70 tabular-nums">
                          {anime.status === 'completed'
                            ? `${anime.totalEpisodes || '?'} Eps`
                            : anime.currentSeconds > 0
                              ? formatTime(anime.currentSeconds)
                              : `${anime.watchedEpisodes.length} done`}
                        </span>
                      </div>
                      <h3 className="font-black text-sm text-[#EEEAD7] line-clamp-1 mt-1 group-hover:text-[#8FA882]">
                        {anime.title}
                      </h3>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-[#181A18] overflow-hidden">
                      <div
                        className={`animate-bar-fill h-full rounded-full ${
                          anime.status === 'completed' ? 'bg-[#8FA882]' : 'bg-[#EEEAD7]'
                        }`}
                        style={{
                          width: `${seriesPct}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* COMPACT TABLE VIEW */
          <div className="animate-page-enter bg-[#242724] rounded-2xl border border-[#757D6F]/35 overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#757D6F]/30 text-[10px] font-black uppercase tracking-wider text-[#EEEAD7]/70 bg-[#181A18]">
                    <th className="py-3 px-4">Series</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Progress</th>
                    <th className="py-3 px-3">Score</th>
                    <th className="py-3 px-3">Storage</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#757D6F]/20 text-xs font-bold">
                  {filteredAnimes.map((anime, index) => {
                    const nextUp = getSmartNextEpisode(anime);
                    return (
                      <tr
                        key={anime.id}
                        style={{ animationDelay: `${index * 40}ms` }}
                        onClick={() => onSelectAnime(anime.id)}
                        className="animate-card-wave hover:bg-[#2E322E] cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {anime.posterUrl ? (
                              <img
                                src={anime.posterUrl}
                                alt={anime.title}
                                className="w-9 h-12 rounded-lg object-cover bg-[#181A18] shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-12 rounded-lg bg-[#181A18] border border-[#757D6F]/30 flex items-center justify-center shrink-0">
                                <Film className="w-4 h-4 text-[#757D6F]" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-black text-[#EEEAD7] truncate max-w-xs">
                                {anime.title}
                              </p>
                              <p className="text-[11px] text-[#EEEAD7]/60 truncate">
                                {anime.studio || 'Anime'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              anime.status === 'completed'
                                ? 'bg-[#8FA882] text-[#181A18]'
                                : anime.status === 'watching'
                                  ? 'bg-[#EEEAD7] text-[#181A18]'
                                  : 'bg-[#181A18] text-[#EEEAD7]/75'
                            }`}
                          >
                            {anime.status === 'completed' ? 'Watched' : anime.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[#EEEAD7] font-black">
                          Ep {anime.currentEpisodeLabel} / {anime.totalEpisodes || '?'}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[#EEEAD7]">
                          {anime.personalRating || anime.score || '-'}
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          {anime.hasLocalFiles ? (
                            <span className="px-2 py-0.5 rounded bg-[#8FA882]/20 text-[#8FA882] font-extrabold">
                              {formatDiskSize(anime.totalDiskMB)}
                            </span>
                          ) : (
                            <span className="text-[#EEEAD7]/50">Poster Saved</span>
                          )}
                        </td>
                        <td
                          className="py-3 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {anime.hasLocalFiles && (
                              <TactileButton
                                variant="amber"
                                size="sm"
                                onClick={() => onSmartPlay(anime)}
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>{nextUp ? `Next Ep ${nextUp.episodeLabel}` : 'Play'}</span>
                              </TactileButton>
                            )}
                            <button
                              onClick={() => onRequestDelete(anime)}
                              className="p-2 rounded-xl bg-[#181A18] hover:bg-[#EEEAD7] text-[#EEEAD7]/70 hover:text-[#181A18] border border-[#757D6F]/30 cursor-pointer"
                              title="Move to Watched or Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </main>
  );
};
