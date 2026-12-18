import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Bookmark,
  FastForward,
  FolderOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Rewind,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { TactileButton } from './components/TactileButton';
import { LibraryView } from './components/LibraryView';
import { DetailView } from './components/DetailView';
import { Modals } from './components/Modals';
import {
  deduplicateJikanParts,
  formatDiskSize,
  formatTime,
  getMainEpisodes,
  normalizeTitle,
  parseSafeInt,
} from './lib/format';
import type {
  AnimeEntry,
  EpisodeFile,
  JikanAnimeItem,
  LiveMpvState,
  SceneBookmark,
} from './types/anime';

function getRecencyKey(anime: AnimeEntry): string {
  return anime.lastWatchedAt || anime.startedAt || '';
}

export function App() {
  const [animes, setAnimes] = useState<AnimeEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'watching' | 'completed' | 'plan' | 'on_hold'>(
    'all'
  );
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'recent' | 'score' | 'title' | 'disk'>('recent');

  const [liveMpv, setLiveMpv] = useState<LiveMpvState>({
    active: false,
    animeId: null,
    episodeLabel: null,
    fileName: null,
    seconds: 0,
    duration: 1420,
    paused: false,
  });
  const [loading, setLoading] = useState(true);
  const [syncingMetadata, setSyncingMetadata] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Scene Bookmark input state
  const [bookmarkNote, setBookmarkNote] = useState<string>('');

  // Add / Rematch Poster Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [rematchingAnime, setRematchingAnime] = useState<AnimeEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [jikanResults, setJikanResults] = useState<JikanAnimeItem[]>([]);
  const [searchingMal, setSearchingMal] = useState(false);
  const [newStatus, setNewStatus] = useState<'watching' | 'completed' | 'plan'>('plan');
  const [newEp, setNewEp] = useState<number>(1);
  const [newMin, setNewMin] = useState<number>(0);
  const [newRating, setNewRating] = useState<number>(9);
  const [newNotes, setNewNotes] = useState<string>('');

  // Mark Completed Modal state
  const [completingAnime, setCompletingAnime] = useState<AnimeEntry | null>(null);
  const [completeRating, setCompleteRating] = useState<number>(9);
  const [completeReview, setCompleteReview] = useState<string>('');
  const [deleteFilesOnComplete, setDeleteFilesOnComplete] = useState<boolean>(false);

  // Archive / Delete Modal state
  const [deletingTarget, setDeletingTarget] = useState<AnimeEntry | null>(null);
  const [deletingEpisode, setDeletingEpisode] = useState<{
    anime: AnimeEntry;
    file: EpisodeFile;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fileImportRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchLibrary = async (rescan = false) => {
    try {
      const res = await fetch(rescan ? '/api/library?rescan=1' : '/api/library');
      const data = await res.json();
      const list: AnimeEntry[] = data.animes || [];
      setAnimes(list);
      if (data.liveMpv) setLiveMpv(data.liveMpv);
      setSyncingMetadata(Boolean(data.syncingMetadata));
    } catch (e) {
      console.error('Failed to fetch Anideck library:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLibrary();
  }, []);

  // Auto-refresh once after background Jikan metadata/poster queue finishes for newly added folders
  useEffect(() => {
    if (!syncingMetadata) return;
    const timer = setTimeout(() => {
      fetchLibrary(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, [syncingMetadata]);

  const handleSendMpvCommand = async (command: unknown[], feedback?: string) => {
    try {
      const res = await fetch('/api/mpv-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command }),
      });
      const data = await res.json();
      if (data.ok && command[0] === 'cycle' && command[1] === 'pause') {
        setLiveMpv((prev) => ({ ...prev, paused: !prev.paused }));
      }
      if (feedback) showNotice(feedback);
    } catch {
      // Ignore
    }
  };

  // Keyboard shortcuts: Ctrl+K, '/', Esc (modal -> back to library), and live MPV playback controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA';
      const hasOpenModal = Boolean(
        showAddModal || rematchingAnime || completingAnime || deletingTarget || deletingEpisode
      );

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowAddModal(true);
      } else if (e.key === '/' && !isInput && !hasOpenModal && !selectedId) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (hasOpenModal) {
          setShowAddModal(false);
          setRematchingAnime(null);
          setCompletingAnime(null);
          setDeletingTarget(null);
          setDeletingEpisode(null);
        } else if (selectedId) {
          setSelectedId(null);
        }
      } else if (liveMpv.active && !isInput && !hasOpenModal) {
        if (e.code === 'Space') {
          e.preventDefault();
          handleSendMpvCommand(['cycle', 'pause'], liveMpv.paused ? 'Resumed MPV' : 'Paused MPV');
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleSendMpvCommand(['seek', -10, 'relative'], 'Rewind -10s');
        } else if (e.key === 'ArrowRight' && e.shiftKey) {
          e.preventDefault();
          handleSendMpvCommand(['seek', 85, 'relative'], 'Skipped Opening (+85s)');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleSendMpvCommand(['seek', 10, 'relative'], 'Forward +10s');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showAddModal,
    rematchingAnime,
    completingAnime,
    deletingTarget,
    deletingEpisode,
    selectedId,
    liveMpv.active,
    liveMpv.paused,
  ]);

  // Poll live MPV status ONLY while active; sync disk state once when MPV exits
  useEffect(() => {
    if (!liveMpv.active) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/mpv-status');
        const status: LiveMpvState = await res.json();
        setLiveMpv(status);
        if (!status.active) {
          fetchLibrary(false);
          return;
        }
        if (status.animeId && status.episodeLabel) {
          setAnimes((prev) =>
            prev.map((a) => {
              if (a.id !== status.animeId) return a;
              const activeFile = a.localFiles?.find((f) => f.episodeLabel === status.episodeLabel);
              const isBonusFile = Boolean(activeFile?.isBonus);
              const updatedWatched =
                !isBonusFile &&
                status.duration > 60 &&
                status.seconds / status.duration >= 0.85 &&
                !a.watchedEpisodes.includes(status.episodeLabel!)
                  ? [...a.watchedEpisodes, status.episodeLabel!]
                  : a.watchedEpisodes;
              return {
                ...a,
                lastWatchedAt: new Date().toISOString(),
                currentEpisodeLabel: status.episodeLabel!,
                currentSeconds: status.seconds,
                durationSeconds: status.duration,
                watchedEpisodes: updatedWatched,
                episodeProgress: {
                  ...a.episodeProgress,
                  [status.episodeLabel!]: {
                    seconds: status.seconds,
                    duration: status.duration,
                  },
                },
              };
            })
          );
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [liveMpv.active]);

  const selectedAnime = useMemo(
    () => animes.find((a) => a.id === selectedId) || null,
    [animes, selectedId]
  );

  const saveAnimeUpdate = async (
    updated: AnimeEntry,
    silent = false,
    forceOverwritePoster = false
  ) => {
    setAnimes((prev) => {
      const exists = prev.some((a) => a.id === updated.id);
      return exists ? prev.map((a) => (a.id === updated.id ? updated : a)) : [updated, ...prev];
    });
    try {
      const res = await fetch('/api/update-anime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...updated, forceOverwritePoster }),
      });
      const data = await res.json();
      if (data?.posterUrl && data.posterUrl !== updated.posterUrl) {
        setAnimes((prev) =>
          prev.map((a) => (a.id === updated.id ? { ...a, posterUrl: data.posterUrl } : a))
        );
      }
      if (!silent) {
        showNotice(
          `Saved "${updated.title}" — Ep ${updated.currentEpisodeLabel} (${formatTime(updated.currentSeconds)})`
        );
      }
    } catch (e) {
      console.error('Failed to save update:', e);
    }
  };

  const getNextMainEpisodeFile = (anime: AnimeEntry, fromLabel = anime.currentEpisodeLabel) => {
    const mainFiles = getMainEpisodes(anime.localFiles);
    if (mainFiles.length === 0) return null;
    const idx = mainFiles.findIndex((f) => f.episodeLabel === fromLabel);
    if (idx !== -1 && idx + 1 < mainFiles.length) return mainFiles[idx + 1];
    if (idx === -1) {
      return mainFiles.find((f) => !anime.watchedEpisodes.includes(f.episodeLabel)) || mainFiles[0];
    }
    return null;
  };

  const getSmartNextEpisode = (anime: AnimeEntry) => {
    const dur = anime.durationSeconds || 1420;
    const isCurrentNearlyDone =
      (dur > 60 && anime.currentSeconds / dur >= 0.85) ||
      anime.watchedEpisodes.includes(anime.currentEpisodeLabel);
    if (!isCurrentNearlyDone) return null;

    const nextFile = getNextMainEpisodeFile(anime);
    if (!nextFile) return null;
    return {
      episodeNum: nextFile.episodeNum,
      episodeLabel: nextFile.episodeLabel,
      file: nextFile,
    };
  };

  const handlePlayMpv = async (
    anime: AnimeEntry,
    epFile?: EpisodeFile,
    customStartSeconds?: number
  ) => {
    const mainFiles = getMainEpisodes(anime.localFiles);
    const targetFile =
      epFile ||
      anime.localFiles?.find((f) => f.episodeLabel === anime.currentEpisodeLabel) ||
      mainFiles[0];

    if (!targetFile) {
      showNotice('No local .mkv file found in anime/ folder for this series.');
      return;
    }

    const savedEp = anime.episodeProgress?.[targetFile.episodeLabel];
    const targetDuration = savedEp?.duration || anime.durationSeconds || 1420;
    const startSeconds =
      typeof customStartSeconds === 'number'
        ? customStartSeconds
        : targetFile.episodeLabel === anime.currentEpisodeLabel
          ? anime.currentSeconds
          : savedEp?.seconds || 0;

    try {
      const res = await fetch('/api/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          animeId: anime.id,
          episodeLabel: targetFile.episodeLabel,
          fullPath: targetFile.fullPath,
          startSeconds,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setLiveMpv(data.liveMpv);
        showNotice(
          `${data.reusedWindow ? 'Switched MPV to' : 'Playing in MPV'}: ${anime.title} — Ep ${targetFile.episodeLabel} (${formatTime(startSeconds)})`
        );
        const nowIso = new Date().toISOString();
        setAnimes((prev) =>
          prev.map((a) =>
            a.id === anime.id
              ? {
                  ...a,
                  lastWatchedAt: nowIso,
                  status: a.status === 'plan' ? 'watching' : a.status,
                  currentEpisode: targetFile.isBonus ? a.currentEpisode : targetFile.episodeNum,
                  currentEpisodeLabel: targetFile.episodeLabel,
                  currentSeconds: startSeconds,
                  durationSeconds: targetDuration,
                }
              : a
          )
        );
      } else {
        showNotice(data.error || 'Failed to launch MPV.');
      }
    } catch {
      showNotice('Failed to contact local MPV launcher.');
    }
  };

  const handleSmartPlay = (anime: AnimeEntry) => {
    const smartNext = getSmartNextEpisode(anime);
    if (smartNext?.file) {
      handlePlayMpv(anime, smartNext.file, 0);
    } else {
      handlePlayMpv(anime);
    }
  };

  const updateAnimeTimestamp = (anime: AnimeEntry, rawSeconds: number, silent = false) => {
    const dur = anime.durationSeconds || 1420;
    const clampedSec = Math.max(
      0,
      Math.min(dur, Math.round(Number.isFinite(rawSeconds) ? rawSeconds : 0))
    );
    saveAnimeUpdate(
      {
        ...anime,
        lastWatchedAt: new Date().toISOString(),
        currentSeconds: clampedSec,
        episodeProgress: {
          ...anime.episodeProgress,
          [anime.currentEpisodeLabel]: { seconds: clampedSec, duration: dur },
        },
      },
      silent
    );
  };

  const handleAddBookmark = (
    targetAnime: AnimeEntry | null = selectedAnime,
    customEpisodeLabel?: string,
    customSeconds?: number
  ) => {
    if (!targetAnime) return;
    const epLabel = customEpisodeLabel || targetAnime.currentEpisodeLabel;
    const sec =
      typeof customSeconds === 'number' ? customSeconds : targetAnime.currentSeconds || 0;
    const labelText = bookmarkNote.trim() || `Saved Scene (Ep ${epLabel})`;
    const newBm: SceneBookmark = {
      id: `bm-${Date.now()}`,
      episodeLabel: epLabel,
      seconds: sec,
      label: labelText,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setBookmarkNote('');
    saveAnimeUpdate({ ...targetAnime, bookmarks: [newBm, ...(targetAnime.bookmarks || [])] }, true);
    showNotice(
      `Bookmarked Ep ${newBm.episodeLabel} at ${formatTime(newBm.seconds)} — "${newBm.label}"`
    );
  };

  const handleDeleteBookmark = (bmId: string) => {
    if (!selectedAnime) return;
    saveAnimeUpdate(
      {
        ...selectedAnime,
        bookmarks: (selectedAnime.bookmarks || []).filter((b) => b.id !== bmId),
      },
      true
    );
  };

  const stepAnimeEpisode = (anime: AnimeEntry, delta: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const files = getMainEpisodes(anime.localFiles);
    const prevEpLabel = anime.currentEpisodeLabel;
    const prevIsBonus = anime.localFiles?.find((f) => f.episodeLabel === prevEpLabel)?.isBonus;
    const updatedWatched =
      delta > 0 && !prevIsBonus && !anime.watchedEpisodes.includes(prevEpLabel)
        ? [...anime.watchedEpisodes, prevEpLabel]
        : anime.watchedEpisodes;

    const nowIso = new Date().toISOString();
    if (files.length > 0) {
      const idx = files.findIndex((f) => f.episodeLabel === anime.currentEpisodeLabel);
      const nextIdx = Math.max(0, Math.min(files.length - 1, (idx === -1 ? 0 : idx) + delta));
      const target = files[nextIdx];
      const savedEp = anime.episodeProgress?.[target.episodeLabel];
      saveAnimeUpdate({
        ...anime,
        lastWatchedAt: nowIso,
        status: anime.status === 'plan' ? 'watching' : anime.status,
        currentEpisode: target.episodeNum,
        currentEpisodeLabel: target.episodeLabel,
        currentSeconds: savedEp?.seconds || 0,
        durationSeconds: savedEp?.duration || 1420,
        watchedEpisodes: updatedWatched,
      });
    } else {
      const nextEp = Math.max(
        1,
        Math.min(anime.totalEpisodes || 999, Math.floor(anime.currentEpisode + delta))
      );
      saveAnimeUpdate({
        ...anime,
        lastWatchedAt: nowIso,
        status: anime.status === 'plan' ? 'watching' : anime.status,
        currentEpisode: nextEp,
        currentEpisodeLabel: String(nextEp).padStart(2, '0'),
        currentSeconds: 0,
        durationSeconds: 1420,
        watchedEpisodes: updatedWatched,
      });
    }
  };

  const toggleWatchedEpisode = (epLabel: string) => {
    if (!selectedAnime) return;
    const exists = selectedAnime.watchedEpisodes.includes(epLabel);
    const updatedWatched = exists
      ? selectedAnime.watchedEpisodes.filter((e) => e !== epLabel)
      : [...selectedAnime.watchedEpisodes, epLabel];
    saveAnimeUpdate({ ...selectedAnime, watchedEpisodes: updatedWatched }, true);
  };

  const markWatchedUpTo = (targetFile: EpisodeFile) => {
    if (!selectedAnime || !selectedAnime.localFiles) return;
    if (targetFile.isBonus) {
      toggleWatchedEpisode(targetFile.episodeLabel);
      return;
    }
    const mainFiles = getMainEpisodes(selectedAnime.localFiles);
    const targetIdx = mainFiles.findIndex((f) => f.id === targetFile.id);
    if (targetIdx === -1) return;

    const labelsUpTo = mainFiles.slice(0, targetIdx + 1).map((f) => f.episodeLabel);
    const merged = Array.from(new Set([...selectedAnime.watchedEpisodes, ...labelsUpTo]));
    const nextFile = mainFiles[targetIdx + 1] || targetFile;
    const savedNext = selectedAnime.episodeProgress?.[nextFile.episodeLabel];

    saveAnimeUpdate({
      ...selectedAnime,
      lastWatchedAt: new Date().toISOString(),
      currentEpisode: nextFile.episodeNum,
      currentEpisodeLabel: nextFile.episodeLabel,
      currentSeconds:
        nextFile.id === targetFile.id ? selectedAnime.currentSeconds : savedNext?.seconds || 0,
      durationSeconds:
        nextFile.id === targetFile.id ? selectedAnime.durationSeconds : savedNext?.duration || 1420,
      watchedEpisodes: merged,
    });
  };

  const handleArchiveAndCleanVideos = async (
    anime: AnimeEntry,
    mode: 'all' | 'watched_only' | 'single',
    epFile?: EpisodeFile,
    ratingOverride?: number,
    reviewOverride?: string
  ) => {
    try {
      const res = await fetch('/api/delete-videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: anime.id,
          mode,
          fullPath: epFile?.fullPath,
          episodeLabel: epFile?.episodeLabel,
          rating: ratingOverride,
          review: reviewOverride,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchLibrary(true);
        if (mode === 'all') {
          showNotice(
            data.freedMB > 0
              ? `Moved "${anime.title}" to Watched & freed ${formatDiskSize(data.freedMB)} (Poster kept!)`
              : `Moved "${anime.title}" to Watched (Poster & record kept!)`
          );
        } else if (mode === 'watched_only') {
          showNotice(
            `Cleaned ${data.deletedCount} watched episodes — Freed ${formatDiskSize(data.freedMB)}`
          );
        } else {
          showNotice(
            `Deleted ${epFile?.isBonus ? epFile.episodeLabel : `Ep ${epFile?.episodeLabel}`} video file — Freed ${formatDiskSize(data.freedMB)}`
          );
        }
      }
    } catch {
      showNotice('Failed to process archive action.');
    } finally {
      setDeletingTarget(null);
      setDeletingEpisode(null);
    }
  };

  const handleConfirmPermanentDelete = async (anime: AnimeEntry) => {
    await fetch('/api/delete-anime', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: anime.id }),
    });
    if (selectedId === anime.id) setSelectedId(null);
    setDeletingTarget(null);
    fetchLibrary();
    showNotice(`Permanently removed "${anime.title}".`);
  };

  const handleConfirmComplete = async () => {
    if (!completingAnime) return;
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });

    if (deleteFilesOnComplete && completingAnime.hasLocalFiles) {
      await handleArchiveAndCleanVideos(
        completingAnime,
        'all',
        undefined,
        completeRating,
        completeReview
      );
      setCompletingAnime(null);
      setDeleteFilesOnComplete(false);
      return;
    }

    const mainFiles = getMainEpisodes(completingAnime.localFiles);
    const allLabels =
      mainFiles.length > 0
        ? mainFiles.map((f) => f.episodeLabel)
        : Array.from({ length: completingAnime.totalEpisodes || 12 }, (_, i) =>
            String(i + 1).padStart(2, '0')
          );

    await saveAnimeUpdate({
      ...completingAnime,
      status: 'completed',
      lastWatchedAt: new Date().toISOString(),
      personalRating: completeRating,
      notes: completeReview || completingAnime.notes,
      completedAt: new Date().toISOString().slice(0, 10),
      watchedEpisodes: Array.from(new Set([...completingAnime.watchedEpisodes, ...allLabels])),
    });
    setCompletingAnime(null);
    setDeleteFilesOnComplete(false);
  };

  const handleOpenExplorer = async (folderName?: string) => {
    await fetch('/api/open-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderName }),
    });
  };

  const handlePrepareFolder = async (anime: AnimeEntry) => {
    try {
      const res = await fetch('/api/prepare-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: anime.id, title: anime.title }),
      });
      const data = await res.json();
      if (data.ok) {
        setAnimes((prev) =>
          prev.map((a) => (a.id === anime.id ? { ...a, folderName: data.folderName } : a))
        );
        showNotice(`Folder "anime/${data.folderName}" ready — Drop .mkv files & click Sync`);
      }
    } catch {
      showNotice('Failed to prepare folder.');
    }
  };

  const handleExportBackup = () => {
    const cleanExport = {
      exportedAt: new Date().toISOString(),
      version: '2.0',
      animes: animes.map(({ localFiles, hasLocalFiles, totalDiskMB, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(cleanExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anideck-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported Anideck backup (.json).');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.animes;
      if (!Array.isArray(list)) {
        showNotice('Invalid backup JSON file.');
        return;
      }
      const res = await fetch('/api/import-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ animes: list }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchLibrary(true);
        showNotice(`Restored ${data.count} anime records.`);
      }
    } catch {
      showNotice('Failed to read backup file.');
    } finally {
      e.target.value = '';
    }
  };

  const checkDuplicate = (candidateTitle: string, malId?: number): AnimeEntry | undefined => {
    const norm = normalizeTitle(candidateTitle);
    return animes.find((a) => {
      if (malId && a.malId === malId) return true;
      if (normalizeTitle(a.title) === norm) return true;
      return a.aliases?.some((al) => normalizeTitle(al) === norm);
    });
  };

  const runMalSearch = async (queryText: string, signal?: AbortSignal) => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setJikanResults([]);
      return;
    }
    setSearchingMal(true);
    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(trimmed)}&limit=10&sfw=true`,
        { signal }
      );
      if (res.ok) {
        const data = await res.json();
        if (signal?.aborted) return;
        const rawList: JikanAnimeItem[] = data.data || [];
        setJikanResults(deduplicateJikanParts(rawList).slice(0, 6));
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setJikanResults([]);
    } finally {
      if (!signal?.aborted) setSearchingMal(false);
    }
  };

  const handleSearchMal = async (e: React.FormEvent) => {
    e.preventDefault();
    await runMalSearch(searchQuery);
  };

  useEffect(() => {
    if (!showAddModal && !rematchingAnime) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setJikanResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      runMalSearch(trimmed, controller.signal);
    }, 380);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, showAddModal, rematchingAnime]);

  const handleRematchPosterFromJikan = async (item: JikanAnimeItem) => {
    if (!rematchingAnime) return;
    const canonicalTitle = item.title_english || item.title;
    const remotePoster = item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
    await saveAnimeUpdate(
      {
        ...rematchingAnime,
        title:
          rematchingAnime.title === rematchingAnime.folderName && canonicalTitle
            ? canonicalTitle
            : rematchingAnime.title,
        aliases: Array.from(
          new Set([
            ...(rematchingAnime.aliases || []),
            canonicalTitle,
            item.title,
            ...(item.title_synonyms || []),
          ])
        ).slice(0, 6),
        malId: item.mal_id,
        posterUrl: remotePoster,
        score: item.score || rematchingAnime.score,
        year: item.year || rematchingAnime.year,
        studio: item.studios?.[0]?.name || rematchingAnime.studio,
        genres: item.genres?.map((g) => g.name).slice(0, 4) || rematchingAnime.genres,
        totalEpisodes: rematchingAnime.hasLocalFiles
          ? rematchingAnime.totalEpisodes
          : item.episodes || rematchingAnime.totalEpisodes,
      },
      true,
      true
    );
    showNotice(`Updated poster for "${rematchingAnime.title}"`);
    setRematchingAnime(null);
    setSearchQuery('');
    setJikanResults([]);
  };

  const handleAddFromJikan = async (item: JikanAnimeItem) => {
    if (rematchingAnime) {
      await handleRematchPosterFromJikan(item);
      return;
    }
    const canonicalTitle = item.title_english || item.title;
    const dup = checkDuplicate(canonicalTitle, item.mal_id);
    if (dup) {
      showNotice(`"${dup.title}" is already in your library.`);
      setSelectedId(dup.id);
      setShowAddModal(false);
      return;
    }

    const totalEps = item.episodes || 12;
    const safeEp = parseSafeInt(newEp, 1, totalEps);
    const safeMin = parseSafeInt(newMin, 0, 240);
    const epLabel = String(newStatus === 'completed' ? totalEps : safeEp).padStart(2, '0');
    await saveAnimeUpdate({
      id: `${item.mal_id}-${canonicalTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: canonicalTitle,
      aliases: Array.from(new Set([item.title, ...(item.title_synonyms || [])])).slice(0, 4),
      status: newStatus,
      currentEpisode: newStatus === 'completed' ? totalEps : safeEp,
      currentEpisodeLabel: epLabel,
      currentSeconds: newStatus === 'watching' ? safeMin * 60 : 0,
      durationSeconds: 1420,
      totalEpisodes: totalEps,
      malId: item.mal_id,
      posterUrl: item.images?.jpg?.large_image_url || item.images?.jpg?.image_url,
      score: item.score,
      year: item.year,
      personalRating: newStatus === 'completed' ? newRating : undefined,
      studio: item.studios?.[0]?.name,
      genres: item.genres?.map((g) => g.name).slice(0, 4),
      startedAt: new Date().toISOString().slice(0, 10),
      completedAt: newStatus === 'completed' ? new Date().toISOString().slice(0, 10) : undefined,
      lastWatchedAt: new Date().toISOString(),
      notes: newNotes,
      watchedEpisodes:
        newStatus === 'completed'
          ? Array.from({ length: totalEps }, (_, i) => String(i + 1).padStart(2, '0'))
          : [],
      episodeProgress: {},
    });
    setShowAddModal(false);
    setSearchQuery('');
    setJikanResults([]);
  };

  const handleAddManual = async () => {
    if (!searchQuery.trim()) return;
    const dup = checkDuplicate(searchQuery.trim());
    if (dup) {
      showNotice(`"${dup.title}" is already in your library.`);
      return;
    }
    const title = searchQuery.trim();
    const safeEp = parseSafeInt(newEp, 1, 999);
    const safeMin = parseSafeInt(newMin, 0, 240);
    const totalEps = Math.max(12, safeEp);
    await saveAnimeUpdate({
      id: `manual-${Date.now()}`,
      title,
      aliases: [],
      status: newStatus,
      currentEpisode: newStatus === 'completed' ? totalEps : safeEp,
      currentEpisodeLabel: String(newStatus === 'completed' ? totalEps : safeEp).padStart(2, '0'),
      currentSeconds: newStatus === 'watching' ? safeMin * 60 : 0,
      durationSeconds: 1420,
      totalEpisodes: totalEps,
      personalRating: newStatus === 'completed' ? newRating : undefined,
      startedAt: new Date().toISOString().slice(0, 10),
      completedAt: newStatus === 'completed' ? new Date().toISOString().slice(0, 10) : undefined,
      lastWatchedAt: new Date().toISOString(),
      notes: newNotes,
      watchedEpisodes:
        newStatus === 'completed'
          ? Array.from({ length: totalEps }, (_, i) => String(i + 1).padStart(2, '0'))
          : [],
      episodeProgress: {},
    });
    setShowAddModal(false);
    setSearchQuery('');
  };

  const watchingAnimes = useMemo(
    () =>
      animes
        .filter((a) => a.status === 'watching')
        .sort((a, b) => getRecencyKey(b).localeCompare(getRecencyKey(a))),
    [animes]
  );

  const heroAnime = useMemo(
    () => watchingAnimes[0] || animes[0] || null,
    [watchingAnimes, animes]
  );

  const liveMpvAnime = useMemo(
    () => (liveMpv.animeId ? animes.find((a) => a.id === liveMpv.animeId) || null : null),
    [animes, liveMpv.animeId]
  );

  const liveMpvNextFile = useMemo(
    () =>
      liveMpvAnime && liveMpv.episodeLabel
        ? getNextMainEpisodeFile(liveMpvAnime, liveMpv.episodeLabel)
        : null,
    [liveMpvAnime, liveMpv.episodeLabel]
  );

  const collectorStats = useMemo(() => {
    let totalWatchedEps = 0;
    let totalDiskMB = 0;
    let totalFiles = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const a of animes) {
      const epsDone =
        a.status === 'completed'
          ? Math.max(a.totalEpisodes || 0, a.watchedEpisodes.length)
          : a.watchedEpisodes.length;
      totalWatchedEps += epsDone;
      totalDiskMB += a.totalDiskMB || 0;
      totalFiles += a.localFiles?.length || 0;
      const r = a.personalRating || a.score;
      if (r) {
        ratingSum += r;
        ratingCount++;
      }
    }

    return {
      totalWatchedEps,
      hoursWatched: Math.round(((totalWatchedEps * 24) / 60) * 10) / 10,
      avgScore: ratingCount > 0 ? (ratingSum / ratingCount).toFixed(1) : '-',
      totalDiskMB,
      totalFiles,
    };
  }, [animes]);

  const tabCounts = useMemo(
    () => ({
      all: animes.length,
      watching: animes.filter((a) => a.status === 'watching').length,
      completed: animes.filter((a) => a.status === 'completed').length,
      plan: animes.filter((a) => a.status === 'plan').length,
      on_hold: animes.filter((a) => a.status === 'on_hold').length,
    }),
    [animes]
  );

  const filteredAnimes = useMemo(() => {
    let list = activeTab === 'all' ? [...animes] : animes.filter((a) => a.status === activeTab);

    if (catalogSearch.trim()) {
      const q = catalogSearch.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.aliases?.some((al) => al.toLowerCase().includes(q)) ||
          a.studio?.toLowerCase().includes(q) ||
          a.genres?.some((g) => g.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'score') {
        return (b.personalRating || b.score || 0) - (a.personalRating || a.score || 0);
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'disk') {
        return (b.totalDiskMB || 0) - (a.totalDiskMB || 0);
      }
      return getRecencyKey(b).localeCompare(getRecencyKey(a));
    });

    return list;
  }, [animes, activeTab, catalogSearch, sortBy]);

  return (
    <div className="min-h-screen bg-[#181A18] text-[#EEEAD7] pb-24 selection:bg-[#8FA882] selection:text-[#181A18]">
      <input
        ref={fileImportRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImportBackup}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-modal-pop fixed bottom-6 right-6 z-50 bg-[#EEEAD7] text-[#181A18] px-5 py-3.5 rounded-2xl border-2 border-[#8FA882] shadow-[0_16px_40px_rgba(0,0,0,0.55)] flex items-center gap-3 font-extrabold text-xs sm:text-sm"
        >
          <Sparkles className="w-4 h-4 text-[#4E6144] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* STICKY HEADER & LIVE MPV REMOTE */}
      <header className="sticky top-0 z-30 bg-[#181A18]/90 backdrop-blur-md border-b border-[#757D6F]/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSelectedId(null)}
              className="flex items-center gap-3 cursor-pointer group text-left"
              title="Back to Library"
            >
              <img
                src="/icon.png"
                alt="Anideck"
                className="w-9 h-9 rounded-xl shadow-md ring-1 ring-[#EEEAD7]/20 group-hover:scale-105 transition-transform duration-200 object-contain"
              />
              <div>
                <span className="text-lg font-black tracking-tight text-[#EEEAD7]">Anideck</span>
                <p className="text-[11px] font-bold text-[#EEEAD7]/60">
                  Personal Anime &amp; MPV Companion
                </p>
              </div>
            </button>

            {selectedId && (
              <TactileButton variant="white" size="sm" onClick={() => setSelectedId(null)}>
                <ArrowLeft className="w-3.5 h-3.5 text-[#181A18]" />
                <span>Library</span>
              </TactileButton>
            )}
          </div>

          {liveMpv.active && (
            <div className="animate-modal-pop flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-[#242724] text-[#EEEAD7] border border-[#8FA882]/40 shadow-lg">
              <span
                className={`w-2 h-2 rounded-full ${
                  liveMpv.paused ? 'bg-[#EEEAD7]/60' : 'bg-[#8FA882] animate-ping'
                }`}
              />
              <span className="text-xs font-black tracking-wide tabular-nums mr-1">
                {liveMpv.paused ? 'PAUSED' : 'MPV'} • Ep {liveMpv.episodeLabel} •{' '}
                {formatTime(liveMpv.seconds)}
              </span>

              <div className="flex items-center gap-1 border-l border-[#EEEAD7]/15 pl-2">
                <button
                  onClick={() => handleSendMpvCommand(['seek', -10, 'relative'], 'Rewind -10s')}
                  className="p-1 rounded-lg hover:bg-[#EEEAD7]/10 text-[#EEEAD7] cursor-pointer"
                  title="Rewind 10s (←)"
                >
                  <Rewind className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() =>
                    handleSendMpvCommand(
                      ['cycle', 'pause'],
                      liveMpv.paused ? 'Resumed MPV' : 'Paused MPV'
                    )
                  }
                  className="p-1 rounded-lg hover:bg-[#EEEAD7]/10 text-[#EEEAD7] cursor-pointer"
                  title="Pause / Resume (Space)"
                >
                  {liveMpv.paused ? (
                    <Play className="w-3.5 h-3.5 fill-current text-[#8FA882]" />
                  ) : (
                    <Pause className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => handleSendMpvCommand(['seek', 10, 'relative'], 'Forward +10s')}
                  className="px-1.5 py-0.5 rounded-lg hover:bg-[#EEEAD7]/10 text-[#EEEAD7] text-[10px] font-black cursor-pointer tabular-nums"
                  title="Forward 10s (→)"
                >
                  +10s
                </button>
                <button
                  onClick={() =>
                    handleSendMpvCommand(['seek', 85, 'relative'], 'Skipped Opening (+85s)')
                  }
                  className="px-2 py-0.5 rounded-lg bg-[#8FA882] hover:bg-[#9DB590] text-[#181A18] text-[10px] font-black cursor-pointer flex items-center gap-1"
                  title="Skip Opening +85s (Shift+→)"
                >
                  <FastForward className="w-3 h-3" />
                  <span>Skip OP</span>
                </button>
                {liveMpvAnime && liveMpvNextFile && (
                  <button
                    onClick={() => handlePlayMpv(liveMpvAnime, liveMpvNextFile, 0)}
                    className="px-2 py-0.5 rounded-lg bg-[#EEEAD7] hover:bg-[#F7F4E8] text-[#181A18] text-[10px] font-black cursor-pointer flex items-center gap-1"
                    title={`Switch MPV to Episode ${liveMpvNextFile.episodeLabel}`}
                  >
                    <SkipForward className="w-3 h-3" />
                    <span>Ep {liveMpvNextFile.episodeLabel}</span>
                  </button>
                )}
                {liveMpvAnime && liveMpv.episodeLabel && (
                  <button
                    onClick={() =>
                      handleAddBookmark(liveMpvAnime, liveMpv.episodeLabel!, liveMpv.seconds)
                    }
                    className="p-1 rounded-lg hover:bg-[#EEEAD7]/10 text-[#8FA882] cursor-pointer"
                    title="Bookmark current live timestamp"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <TactileButton
              variant="slate"
              size="sm"
              onClick={() => handleOpenExplorer()}
              title="Open local anime/ folder in Windows Explorer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#8FA882]" />
              <span className="hidden sm:inline">Folder</span>
            </TactileButton>

            <TactileButton
              variant="emerald"
              size="sm"
              onClick={() => {
                fetchLibrary(true);
                showNotice('Synced anime/ folder & local posters.');
              }}
              title="Sync newly added folders in anime/"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#EEEAD7] ${syncingMetadata ? 'animate-spin' : ''}`}
              />
              <span>Sync</span>
            </TactileButton>

            <TactileButton variant="amber" size="sm" onClick={() => setShowAddModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Anime</span>
            </TactileButton>
          </div>
        </div>
      </header>

      {!selectedAnime ? (
        <LibraryView
          heroAnime={heroAnime}
          collectorStats={collectorStats}
          tabCounts={tabCounts}
          filteredAnimes={filteredAnimes}
          loading={loading}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          viewMode={viewMode}
          setViewMode={setViewMode}
          catalogSearch={catalogSearch}
          setCatalogSearch={setCatalogSearch}
          sortBy={sortBy}
          setSortBy={setSortBy}
          searchInputRef={searchInputRef}
          onSelectAnime={setSelectedId}
          onPlayMpv={handlePlayMpv}
          onSmartPlay={handleSmartPlay}
          getSmartNextEpisode={getSmartNextEpisode}
          onStepEpisode={stepAnimeEpisode}
          onPrepareFolder={handlePrepareFolder}
          onRequestDelete={setDeletingTarget}
          onExportBackup={handleExportBackup}
          onTriggerImport={() => fileImportRef.current?.click()}
        />
      ) : (
        <DetailView
          anime={selectedAnime}
          smartNext={getSmartNextEpisode(selectedAnime)}
          bookmarkNote={bookmarkNote}
          setBookmarkNote={setBookmarkNote}
          onSaveUpdate={saveAnimeUpdate}
          onUpdateTimestamp={updateAnimeTimestamp}
          onPlayMpv={handlePlayMpv}
          onStepEpisode={stepAnimeEpisode}
          onToggleWatched={toggleWatchedEpisode}
          onMarkWatchedUpTo={markWatchedUpTo}
          onAddBookmark={() => handleAddBookmark()}
          onDeleteBookmark={handleDeleteBookmark}
          onPrepareFolder={handlePrepareFolder}
          onOpenFolder={handleOpenExplorer}
          onOpenRematch={(anime) => {
            setRematchingAnime(anime);
            setSearchQuery(anime.title);
          }}
          onOpenComplete={(anime) => {
            setCompletingAnime(anime);
            setCompleteRating(anime.personalRating || 9);
            setCompleteReview(anime.notes || '');
          }}
          onOpenDeleteTarget={setDeletingTarget}
          onOpenDeleteEpisode={(anime, file) => setDeletingEpisode({ anime, file })}
        />
      )}

      <Modals
        showAddModal={showAddModal}
        rematchingAnime={rematchingAnime}
        onCloseAddModal={() => {
          setShowAddModal(false);
          setRematchingAnime(null);
        }}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        jikanResults={jikanResults}
        searchingMal={searchingMal}
        newStatus={newStatus}
        setNewStatus={setNewStatus}
        newEp={newEp}
        setNewEp={setNewEp}
        newMin={newMin}
        setNewMin={setNewMin}
        newRating={newRating}
        setNewRating={setNewRating}
        newNotes={newNotes}
        setNewNotes={setNewNotes}
        onSearchMal={handleSearchMal}
        onAddManual={handleAddManual}
        onAddFromJikan={handleAddFromJikan}
        checkDuplicate={checkDuplicate}
        deletingTarget={deletingTarget}
        onCloseDeleteTarget={() => setDeletingTarget(null)}
        onArchiveAndCleanVideos={handleArchiveAndCleanVideos}
        onConfirmPermanentDelete={handleConfirmPermanentDelete}
        deletingEpisode={deletingEpisode}
        onCloseDeleteEpisode={() => setDeletingEpisode(null)}
        completingAnime={completingAnime}
        onCloseCompleteModal={() => setCompletingAnime(null)}
        completeRating={completeRating}
        setCompleteRating={setCompleteRating}
        completeReview={completeReview}
        setCompleteReview={setCompleteReview}
        deleteFilesOnComplete={deleteFilesOnComplete}
        setDeleteFilesOnComplete={setDeleteFilesOnComplete}
        onConfirmComplete={handleConfirmComplete}
      />
    </div>
  );
}

export default App;
