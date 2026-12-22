import React from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Film,
  FolderOpen,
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
  mpvActive: boolean;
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
  mpvActive,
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
  const heroEpPct = heroAnime
    ? Math.min(
        100,
        Math.max(
          heroAnime.currentSeconds > 0 ? 3 : 0,
          Math.round((heroAnime.currentSeconds / (heroAnime.durationSeconds || 1420)) * 100)
        )
      )
    : 0;

  return (
    <main key="home-screen" className="animate-page-enter">
      {/* 1. FULL-BLEED ATMOSPHERIC BILLBOARD HERO (NAKED, ZERO OUTER BOX) */}
      {heroAnime ? (
        <section className="relative w-full min-h-[470px] sm:min-h-[530px] flex items-end pt-24 pb-12 overflow-hidden">
          {/* Ambient Blurred Poster Lighting Backdrop */}
          {heroAnime.posterUrl && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="billboard-breathe w-full h-full">
                <img
                  key={`backdrop-${heroAnime.id}`}
                  src={heroAnime.posterUrl}
                  alt=""
                  aria-hidden="true"
                  className="animate-billboard-settle w-full h-full object-cover object-center blur-2xl saturate-125"
                />
              </div>
              <div className="billboard-fade-left absolute inset-0" />
              <div className="billboard-fade-bottom absolute inset-0" />
            </div>
          )}

          <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 w-full flex flex-col-reverse md:flex-row md:items-end justify-between gap-8 md:gap-12">
            {/* Editorial Copy */}
            <div className="flex-1 min-w-0 space-y-5 max-w-2xl">
              <div
                style={{ animationDelay: '40ms' }}
                className="animate-hero-rise flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-black uppercase tracking-[0.14em] text-[#D4D4D4]"
              >
                <span className="inline-flex items-center gap-2 text-white">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      mpvActive ? 'bg-[#E50914] animate-ping' : 'bg-[#E50914]'
                    }`}
                  />
                  {heroAnime.status === 'watching' ? 'Continue Watching' : 'Featured'}
                </span>
                {heroAnime.score && (
                  <>
                    <span className="text-white/25">/</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-[#F2F2F2]">
                      <Star className="w-3 h-3 fill-white text-white" />
                      {heroAnime.score}
                    </span>
                  </>
                )}
                {heroAnime.studio && (
                  <>
                    <span className="text-white/25">/</span>
                    <span>{heroAnime.studio}</span>
                  </>
                )}
                {heroAnime.hasLocalFiles && (
                  <>
                    <span className="text-white/25">/</span>
                    <span className="tabular-nums text-[#A3A3A3]">
                      {getMainEpisodes(heroAnime.localFiles).length} on disk ·{' '}
                      {formatDiskSize(heroAnime.totalDiskMB)}
                    </span>
                  </>
                )}
              </div>

              <div style={{ animationDelay: '90ms' }} className="animate-hero-rise space-y-2">
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-[-0.03em] leading-[1.03] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                  {heroAnime.title}
                </h1>
                {heroAnime.genres && heroAnime.genres.length > 0 && (
                  <p className="text-xs sm:text-sm font-bold text-[#B3B3B3] tracking-wide">
                    {heroAnime.genres.join('  ·  ')}
                  </p>
                )}
              </div>

              {/* Naked 2px Crimson Hairline Progress Bar */}
              <div style={{ animationDelay: '140ms' }} className="animate-hero-rise max-w-md space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
                  <span className="text-[#F2F2F2]">
                    Ep {heroAnime.currentEpisodeLabel}
                    <span className="text-[#9E9E9E] font-bold">
                      {' '}
                      / {heroAnime.totalEpisodes || '?'}
                    </span>
                  </span>
                  <span className="text-[#B3B3B3]">
                    {formatTime(heroAnime.currentSeconds)}
                    <span className="text-[#737373]">
                      {' '}
                      / {formatTime(heroAnime.durationSeconds || 1420)}
                    </span>
                  </span>
                </div>
                <div className="w-full h-[2px] bg-white/20 overflow-hidden rounded-full">
                  <div
                    className="animate-bar-fill h-full bg-[#E50914] rounded-full"
                    style={{ width: `${heroEpPct}%` }}
                  />
                </div>
              </div>

              {/* Flat Sleek Cinema Actions */}
              <div
                style={{ animationDelay: '190ms' }}
                className="animate-hero-rise flex flex-wrap items-center gap-3 pt-1"
              >
                {heroAnime.hasLocalFiles ? (
                  (() => {
                    const smartNext = getSmartNextEpisode(heroAnime);
                    if (smartNext && smartNext.file) {
                      return (
                        <>
                          <TactileButton
                            variant="amber"
                            size="lg"
                            onClick={() => onPlayMpv(heroAnime, smartNext.file, 0)}
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Play Ep {smartNext.episodeLabel}</span>
                          </TactileButton>
                          <TactileButton
                            variant="white"
                            size="lg"
                            onClick={() => onPlayMpv(heroAnime)}
                          >
                            <span>
                              Resume {heroAnime.currentEpisodeLabel} (
                              {formatTime(heroAnime.currentSeconds)})
                            </span>
                          </TactileButton>
                        </>
                      );
                    }
                    return (
                      <TactileButton
                        variant="amber"
                        size="lg"
                        onClick={() => onPlayMpv(heroAnime)}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {heroAnime.currentSeconds > 5 ? 'Resume' : 'Play'} Ep{' '}
                          {heroAnime.currentEpisodeLabel}
                        </span>
                      </TactileButton>
                    );
                  })()
                ) : (
                  <TactileButton
                    variant="amber"
                    size="lg"
                    onClick={() => onPrepareFolder(heroAnime)}
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Prepare Folder</span>
                  </TactileButton>
                )}

                <TactileButton
                  variant="white"
                  size="lg"
                  onClick={() => onSelectAnime(heroAnime.id)}
                >
                  <span>Episodes</span>
                  <ChevronRight className="w-4 h-4" />
                </TactileButton>

                <TactileButton
                  variant="slate"
                  size="md"
                  onClick={() => onStepEpisode(heroAnime, 1)}
                >
                  <Check className="w-4 h-4" />
                  <span>+1 Ep</span>
                </TactileButton>
              </div>
            </div>

            {/* Crisp Sharp Upright Poster Anchor */}
            <div
              onClick={() => onSelectAnime(heroAnime.id)}
              style={{ animationDelay: '120ms' }}
              className="animate-hero-rise poster-card-spring hidden sm:block w-40 lg:w-52 aspect-[2/3] rounded-lg overflow-hidden bg-[#1D1D1D] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] shrink-0 cursor-pointer group"
            >
              {heroAnime.posterUrl ? (
                <img
                  src={heroAnime.posterUrl}
                  alt={heroAnime.title}
                  className="poster-img-zoom w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Film className="w-10 h-10 text-[#525252]" />
                </div>
              )}
              <div aria-hidden="true" className="poster-sheen" />
            </div>
          </div>
        </section>
      ) : (
        <div className="h-24" />
      )}

      {/* 2. NAKED LIBRARY NAVIGATION & COLLECTOR TELEMETRY */}
      <section className="max-w-7xl mx-auto px-5 sm:px-10 pt-2 space-y-8">
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-3">
            {/* Underline Tabs */}
            <nav className="flex flex-wrap items-center gap-6" aria-label="Library filter">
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
                    className={`relative pb-3 -mb-[13px] text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
                      active ? 'text-white' : 'text-[#9E9E9E] hover:text-[#E5E5E5]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[11px] font-bold tabular-nums text-[#737373]">
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E50914] rounded-full" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Borderless Search, Sort & View Controls */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 text-[#737373] absolute left-0 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter library... (/)"
                  className="w-full pl-5 pr-2 py-1 bg-transparent border-b border-white/15 focus:border-white text-xs font-bold text-[#F2F2F2] placeholder:text-[#737373] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3 text-[11px] font-extrabold">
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
                    className={`cursor-pointer transition-colors duration-150 ${
                      sortBy === s.id
                        ? 'text-white underline decoration-[#E50914] decoration-2 underline-offset-4'
                        : 'text-[#9E9E9E] hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 pl-2 border-l border-white/10">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded cursor-pointer transition-colors duration-150 ${
                    viewMode === 'grid' ? 'text-white' : 'text-[#737373] hover:text-[#D4D4D4]'
                  }`}
                  title="Poster Grid"
                  aria-label="Poster Grid"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded cursor-pointer transition-colors duration-150 ${
                    viewMode === 'table' ? 'text-white' : 'text-[#737373] hover:text-[#D4D4D4]'
                  }`}
                  title="Compact List"
                  aria-label="Compact List"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Quiet Single-Line Collector Telemetry (Signature Anideck touch, zero box) */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-bold text-[#9E9E9E] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <strong className="text-[#E5E5E5]">{collectorStats.hoursWatched} hrs</strong>{' '}
                watched ({collectorStats.totalWatchedEps} eps)
              </span>
              <span className="text-white/20">·</span>
              <span>
                Avg <strong className="text-[#E5E5E5]">{collectorStats.avgScore}</strong> / 10
              </span>
              <span className="text-white/20">·</span>
              <span>
                <strong className="text-[#E5E5E5]">
                  {formatDiskSize(collectorStats.totalDiskMB)}
                </strong>{' '}
                ({collectorStats.totalFiles} files local)
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer transition-colors duration-150"
              >
                <Download className="w-3 h-3" />
                <span>Backup</span>
              </button>
              <button
                onClick={onTriggerImport}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer transition-colors duration-150"
              >
                <Upload className="w-3 h-3" />
                <span>Restore</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. FRAMELESS POSTER GALLERY / OPEN HAIRLINE TABLE */}
        {loading ? (
          <div className="py-24 text-center text-sm font-bold text-[#9E9E9E]">
            Loading library...
          </div>
        ) : filteredAnimes.length === 0 ? (
          <div className="animate-page-enter py-20 text-center space-y-3">
            <Film className="w-9 h-9 text-[#525252] mx-auto" />
            <p className="text-base font-black text-[#F2F2F2]">No anime in this view</p>
            <p className="text-xs font-bold text-[#9E9E9E] max-w-md mx-auto">
              Drop an anime folder into <code className="text-[#E5E5E5]">Anideck/anime/</code> and
              click <strong className="text-white">Sync</strong>, or click{' '}
              <strong className="text-white">Add</strong> to track a watchlist title.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div
            key={`grid-${activeTab}-${sortBy}`}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-5 gap-y-9"
          >
            {filteredAnimes.map((anime, index) => {
              const seriesPct = getSeriesProgressPct(anime);
              const nextUp = getSmartNextEpisode(anime);

              return (
                <article
                  key={anime.id}
                  style={{ animationDelay: `${index * 45}ms` }}
                  onClick={() => {
                    onSelectAnime(anime.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="animate-card-wave poster-card-spring group cursor-pointer space-y-2.5"
                >
                  {/* Naked Frameless 2:3 Poster */}
                  <div className="relative aspect-[2/3] w-full rounded-lg bg-[#1D1D1D] overflow-hidden shadow-[0_14px_34px_-12px_rgba(0,0,0,0.8)]">
                    {anime.posterUrl ? (
                      <img
                        src={anime.posterUrl}
                        alt={anime.title}
                        className="poster-img-zoom w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                        <Film className="w-9 h-9 text-[#525252] mb-2" />
                        <span className="text-xs font-black text-[#D4D4D4]">{anime.title}</span>
                      </div>
                    )}
                    <div aria-hidden="true" className="poster-sheen" />

                    {/* Subtle Top-Right Delete Trigger on Hover */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDelete(anime);
                      }}
                      className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    >
                      <button
                        className="p-1.5 rounded-full bg-black/70 hover:bg-white text-white hover:text-[#141414] backdrop-blur-md cursor-pointer"
                        title="Move to Watched (Keep Poster) or Delete"
                        aria-label="Archive or delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Netflix-style Hover Scrim Reveal */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-x-0 bottom-0 pt-14 pb-3 px-3 bg-gradient-to-t from-black/95 via-black/65 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center gap-2"
                    >
                      {anime.hasLocalFiles ? (
                        <button
                          onClick={() => onSmartPlay(anime)}
                          className="flex-1 py-1.5 px-2.5 rounded bg-white hover:bg-[#E5E5E5] text-[#141414] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{nextUp ? `Ep ${nextUp.episodeLabel}` : 'Play'}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onSelectAnime(anime.id)}
                          className="flex-1 py-1.5 px-2.5 rounded bg-white/20 hover:bg-white/30 text-white text-[11px] font-extrabold backdrop-blur-md cursor-pointer"
                        >
                          Open
                        </button>
                      )}

                      {anime.status !== 'completed' && (
                        <button
                          onClick={(e) => onStepEpisode(anime, 1, e)}
                          className="py-1.5 px-2 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold backdrop-blur-md cursor-pointer tabular-nums"
                        >
                          +1
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Naked Caption Directly on Canvas (Zero Card Box) */}
                  <div className="space-y-1.5 px-0.5">
                    <div className="w-full h-[2px] bg-white/15 rounded-full overflow-hidden">
                      <div
                        className={`animate-bar-fill h-full rounded-full ${
                          anime.status === 'completed' ? 'bg-white/70' : 'bg-[#E50914]'
                        }`}
                        style={{ width: `${seriesPct}%` }}
                      />
                    </div>
                    <h3 className="font-extrabold text-sm text-[#E5E5E5] group-hover:text-white line-clamp-1 transition-colors duration-150">
                      {anime.title}
                    </h3>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9E9E9E] tabular-nums">
                      <span>
                        {anime.status === 'completed'
                          ? `Watched · ${anime.totalEpisodes || '?'} Eps`
                          : anime.status === 'watching'
                            ? `Ep ${anime.currentEpisodeLabel} / ${anime.totalEpisodes || '?'}`
                            : anime.status === 'on_hold'
                              ? 'On Hold'
                              : 'Watchlist'}
                      </span>
                      {(anime.personalRating || anime.score) && (
                        <span className="inline-flex items-center gap-1 text-[#C4C4C4]">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {anime.personalRating ? `${anime.personalRating}` : anime.score}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* OPEN HAIRLINE TABLE VIEW */
          <div className="animate-page-enter overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] font-black uppercase tracking-[0.14em] text-[#737373]">
                  <th className="py-3 pr-4">Series</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Progress</th>
                  <th className="py-3 px-3">Score</th>
                  <th className="py-3 px-3">Storage</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs font-bold">
                {filteredAnimes.map((anime, index) => {
                  const nextUp = getSmartNextEpisode(anime);
                  return (
                    <tr
                      key={anime.id}
                      style={{ animationDelay: `${index * 35}ms` }}
                      onClick={() => onSelectAnime(anime.id)}
                      className="animate-card-wave hover:bg-white/[0.04] cursor-pointer transition-colors duration-150"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3.5">
                          {anime.posterUrl ? (
                            <img
                              src={anime.posterUrl}
                              alt={anime.title}
                              className="w-9 h-13 aspect-[2/3] rounded object-cover bg-[#1D1D1D] shrink-0"
                            />
                          ) : (
                            <div className="w-9 aspect-[2/3] rounded bg-[#1D1D1D] flex items-center justify-center shrink-0">
                              <Film className="w-4 h-4 text-[#525252]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#F2F2F2] truncate max-w-xs">
                              {anime.title}
                            </p>
                            <p className="text-[11px] text-[#9E9E9E] truncate">
                              {anime.studio || 'Anime'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`text-[11px] font-extrabold uppercase tracking-wider ${
                            anime.status === 'watching'
                              ? 'text-[#E50914]'
                              : anime.status === 'completed'
                                ? 'text-[#E5E5E5]'
                                : 'text-[#9E9E9E]'
                          }`}
                        >
                          {anime.status === 'completed' ? 'Watched' : anime.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-[#F2F2F2] font-extrabold">
                        Ep {anime.currentEpisodeLabel}
                        <span className="text-[#737373]"> / {anime.totalEpisodes || '?'}</span>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-[#D4D4D4]">
                        {anime.personalRating || anime.score || '-'}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-[#9E9E9E]">
                        {anime.hasLocalFiles ? formatDiskSize(anime.totalDiskMB) : 'Cleaned'}
                      </td>
                      <td className="py-3.5 pl-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          {anime.hasLocalFiles && (
                            <TactileButton
                              variant="amber"
                              size="sm"
                              onClick={() => onSmartPlay(anime)}
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>{nextUp ? `Ep ${nextUp.episodeLabel}` : 'Play'}</span>
                            </TactileButton>
                          )}
                          <button
                            onClick={() => onRequestDelete(anime)}
                            className="p-2 rounded text-[#9E9E9E] hover:text-white hover:bg-white/10 cursor-pointer"
                            title="Move to Watched or Delete"
                            aria-label="Archive or delete"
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
        )}
      </section>
    </main>
  );
};
