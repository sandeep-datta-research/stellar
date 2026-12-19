import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../audio/AudioEngine';
import {
  AppearanceSettings,
  AppRoute,
  EqSettings,
  FxSettings,
  ListenEvent,
  LyricsResult,
  Playlist,
  RepeatMode,
  Track,
  UserProfile,
} from '../types';
import { fetchLyrics } from '../services/lyricsApi';
import {
  cleanFileTitle,
  deleteLocalAudioBlob,
  getAudioDurationFromUrl,
  resolveLocalAudioUrl,
  saveLocalAudioBlob,
} from '../services/localFiles';
import { fetchHomeCatalog, generateOfflineDemoTrack } from '../services/musicApi';
import { extractDominantColor, makeFallbackCover, uid } from '../utils';

const STORAGE_KEY = 'mochy-music-web-v1';

const DEFAULT_EQ: EqSettings = {
  enabled: false,
  preset: 'Flat',
  bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  preamp: 0,
};

const DEFAULT_FX: FxSettings = {
  eightDEnabled: false,
  eightDSpeed: 0.14,
  eightDDepth: 0.9,
  spatialEnabled: false,
  spatialWidth: 0.55,
  reverbPreset: 'off',
  reverbMix: 0.28,
  bassBoost: 0,
  clarity: 0,
  playbackRate: 1.0,
  crossfadeSec: 0,
  preservePitch: true,
  normalize: false,
};

const DEFAULT_APPEARANCE: AppearanceSettings = {
  coverRadius: 20,
  blurLevel: 'high',
  accentColor: '#f5e27a',
  animationSpeed: 'normal',
  playerStyle: 'desktop',
  lyricsSize: 1.0,
  showQualityBadge: true,
};

const DEFAULT_PROFILE: UserProfile = {
  name: 'Stellar Listener',
  handle: `USR#${Math.floor(100000000 + Math.random() * 899999999)}`,
  joinedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
};

interface PersistedData {
  localTracks: Track[];
  cachedTracks: Track[];
  likedIds: string[];
  playlists: Playlist[];
  recentIds: string[];
  listenHistory: ListenEvent[];
  eq: EqSettings;
  fx: FxSettings;
  appearance: AppearanceSettings;
  profile: UserProfile;
  volume: number;
}

function isDeadSource(t: Track): boolean {
  return t.audioUrl?.includes('source=ytm') || t.id.startsWith('ytm-') || t.id.startsWith('ytv-');
}

function loadPersisted(): Partial<PersistedData> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    // Automatically strip stale cached YouTube tracks from older sessions so they never 404
    const cleanCached = (parsed.cachedTracks || []).filter((t) => !isDeadSource(t)).map((t) =>
      t.hls && t.audioUrl.startsWith('/api/sc/hls')
        ? { ...t, audioUrl: t.audioUrl.replace('/api/sc/hls', '/api/sc/playlist') }
        : t
    );
    const deadIds = new Set(
      (parsed.cachedTracks || []).filter(isDeadSource).map((t) => t.id)
    );
    const isDeadId = (id: string) => deadIds.has(id) || id.startsWith('ytm-') || id.startsWith('ytv-');
    return {
      ...parsed,
      cachedTracks: cleanCached,
      recentIds: (parsed.recentIds || []).filter((id) => !isDeadId(id)),
      likedIds: (parsed.likedIds || []).filter((id) => !isDeadId(id)),
    };
  } catch {
    return {};
  }
}

interface MochyContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  playerOpen: boolean;
  setPlayerOpen: (v: boolean) => void;
  queueOpen: boolean;
  setQueueOpen: (v: boolean) => void;
  toast: string | null;
  showToast: (msg: string) => void;

  // Library & catalog
  catalog: Track[];
  localTracks: Track[];
  likedIds: string[];
  playlists: Playlist[];
  recentIds: string[];
  trending: Track[];
  discoverTracks: Track[];
  isLoadingCatalog: boolean;
  allTracksMap: Map<string, Track>;

  // Playback
  queue: Track[];
  queueIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  dominantColor: string;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;

  // Settings & profile
  eq: EqSettings;
  fx: FxSettings;
  appearance: AppearanceSettings;
  profile: UserProfile;
  listenHistory: ListenEvent[];

  // Actions
  playTrack: (track: Track, list?: Track[]) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (idx: number) => void;
  clearQueue: () => void;
  toggleLike: (track: Track) => void;
  isLiked: (id: string) => boolean;
  importFiles: (files: FileList | File[]) => Promise<void>;
  removeLocalTrack: (track: Track) => Promise<void>;
  createPlaylist: (name: string, description?: string) => Playlist;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  updateEq: (patch: Partial<EqSettings>) => void;
  updateFx: (patch: Partial<FxSettings>) => void;
  updateAppearance: (patch: Partial<AppearanceSettings>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  setCustomLyrics: (trackId: string, lrc: string) => void;
  refreshHome: () => Promise<void>;
  registerTracks: (tracks: Track[]) => void;
}

const MochyContext = createContext<MochyContextValue | null>(null);

export const MochyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPersisted(), []);

  const [route, setRoute] = useState<AppRoute>('home');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [localTracks, setLocalTracks] = useState<Track[]>(initial.localTracks || []);
  const [cachedTracks, setCachedTracks] = useState<Track[]>(initial.cachedTracks || []);
  const [trending, setTrending] = useState<Track[]>([]);
  const [discoverTracks, setDiscoverTracks] = useState<Track[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  const [likedIds, setLikedIds] = useState<string[]>(initial.likedIds || []);
  const [playlists, setPlaylists] = useState<Playlist[]>(initial.playlists || []);
  const [recentIds, setRecentIds] = useState<string[]>(initial.recentIds || []);
  const [listenHistory, setListenHistory] = useState<ListenEvent[]>(initial.listenHistory || []);

  const [eq, setEq] = useState<EqSettings>({ ...DEFAULT_EQ, ...initial.eq });
  const [fx, setFx] = useState<FxSettings>({ ...DEFAULT_FX, ...initial.fx });
  const [appearance, setAppearance] = useState<AppearanceSettings>({ ...DEFAULT_APPEARANCE, ...initial.appearance });
  const [profile, setProfile] = useState<UserProfile>({ ...DEFAULT_PROFILE, ...initial.profile });

  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(initial.volume ?? 0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [dominantColor, setDominantColor] = useState('#3b3b52');
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const currentTrack = queueIndex >= 0 ? queue[queueIndex] || null : null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const registerTracks = useCallback((tracks: Track[]) => {
    if (!tracks.length) return;
    setCachedTracks((prev) => {
      const map = new Map(prev.map((t) => [t.id, t]));
      for (const t of tracks) {
        if (t.source !== 'local' && t.source !== 'synth') {
          map.set(t.id, t);
        }
      }
      return Array.from(map.values()).slice(-120);
    });
  }, []);

  // Build map of all known tracks
  const allTracksMap = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of cachedTracks) map.set(t.id, t);
    for (const t of trending) map.set(t.id, t);
    for (const t of discoverTracks) map.set(t.id, t);
    for (const t of localTracks) map.set(t.id, t);
    for (const t of queue) map.set(t.id, t);
    return map;
  }, [cachedTracks, trending, discoverTracks, localTracks, queue]);

  const catalog = useMemo(() => Array.from(allTracksMap.values()), [allTracksMap]);

  // Persist to localStorage
  useEffect(() => {
    try {
      const payload: PersistedData = {
        localTracks: localTracks.map((t) => ({ ...t, audioUrl: '' })), // blob URLs are recreated from IndexedDB
        cachedTracks: cachedTracks.slice(-100),
        likedIds,
        playlists,
        recentIds: recentIds.slice(0, 40),
        listenHistory: listenHistory.slice(-400),
        eq,
        fx,
        appearance,
        profile,
        volume,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // storage quota exceeded
    }
  }, [localTracks, cachedTracks, likedIds, playlists, recentIds, listenHistory, eq, fx, appearance, profile, volume]);

  // Apply CSS appearance vars
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cover-radius', `${appearance.coverRadius}px`);
    root.style.setProperty('--accent', appearance.accentColor);
    root.setAttribute('data-blur', appearance.blurLevel);
    root.setAttribute('data-motion', appearance.animationSpeed);
  }, [appearance]);

  // Sync audio DSP params
  useEffect(() => {
    audioEngine.applyEq(eq);
  }, [eq]);
  useEffect(() => {
    audioEngine.applyFx(fx);
  }, [fx]);
  useEffect(() => {
    audioEngine.setVolume(volume);
  }, [volume]);
  useEffect(() => {
    audioEngine.setMuted(muted);
  }, [muted]);

  // Load initial home catalog (JioSaavn-first smart feed + offline fallback)
  const refreshHome = useCallback(async () => {
    setIsLoadingCatalog(true);
    try {
      const home = await fetchHomeCatalog();
      const combinedTrending = home.trending;
      const combinedDiscover = home.discover;

      if (combinedTrending.length === 0) {
        const demo = generateOfflineDemoTrack();
        setTrending([demo]);
        setDiscoverTracks([demo]);
        setQueue((q) => (q.length ? q : [demo]));
        setQueueIndex((i) => (i >= 0 ? i : 0));
      } else {
        setTrending(combinedTrending);
        setDiscoverTracks(combinedDiscover.length ? combinedDiscover : combinedTrending);
        registerTracks([...combinedTrending, ...combinedDiscover]);
        setQueue((q) => (q.length ? q : combinedTrending));
        setQueueIndex((i) => (i >= 0 ? i : 0));
      }
    } catch {
      const demo = generateOfflineDemoTrack();
      setTrending([demo]);
      setDiscoverTracks([demo]);
      setQueue((q) => (q.length ? q : [demo]));
      setQueueIndex((i) => (i >= 0 ? i : 0));
    } finally {
      setIsLoadingCatalog(false);
    }
  }, [registerTracks]);

  useEffect(() => {
    refreshHome();
  }, [refreshHome]);

  // Track listening time for Stats & Re'cap
  const listenAccumRef = useRef(0);
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const id = window.setInterval(() => {
      listenAccumRef.current += 5;
      if (listenAccumRef.current >= 5) {
        const secs = listenAccumRef.current;
        listenAccumRef.current = 0;
        setListenHistory((prev) => [
          ...prev.slice(-399),
          {
            trackId: currentTrack.id,
            title: currentTrack.title,
            artist: currentTrack.artist,
            genre: currentTrack.genre || 'Pop',
            seconds: secs,
            timestamp: Date.now(),
            month: new Date().getMonth(),
          },
        ]);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [isPlaying, currentTrack]);

  // Play a specific track
  const playTrack = useCallback(
    async (track: Track, list?: Track[]) => {
      let targetQueue = queue;
      let targetIndex = queue.findIndex((t) => t.id === track.id);

      if (list && list.length > 0) {
        targetQueue = list;
        targetIndex = list.findIndex((t) => t.id === track.id);
        if (targetIndex === -1) {
          targetQueue = [track, ...list];
          targetIndex = 0;
        }
        setQueue(targetQueue);
        registerTracks(targetQueue);
      } else if (targetIndex === -1) {
        targetQueue = [track, ...queue];
        targetIndex = 0;
        setQueue(targetQueue);
        registerTracks([track]);
      }

      setQueueIndex(targetIndex);
      setRecentIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 40));

      let url = track.audioUrl;
      if (track.source === 'local' && track.localFileKey) {
        const resolved = await resolveLocalAudioUrl(track.localFileKey);
        if (!resolved) {
          showToast('Local file missing from browser storage. Please re-import it.');
          return;
        }
        url = resolved;
      }

      if (!url) {
        showToast('No playable stream URL for this track.');
        return;
      }

      let isHls = Boolean(track.hls);
      if (isHls && url.startsWith('/api/sc/hls')) {
        url = url.replace('/api/sc/hls', '/api/sc/playlist');
      }

      setCurrentTime(0);
      setDuration(track.duration || 0);
      await audioEngine.loadAndPlay(url, true, fx.crossfadeSec, isHls);
    },
    [queue, fx.crossfadeSec, registerTracks, showToast]
  );

  // Refs for callbacks inside audioEngine event handlers
  const queueRef = useRef(queue);
  const queueIndexRef = useRef(queueIndex);
  const repeatRef = useRef(repeat);
  const shuffleRef = useRef(shuffle);
  const playTrackRef = useRef(playTrack);
  useEffect(() => {
    queueRef.current = queue;
    queueIndexRef.current = queueIndex;
    repeatRef.current = repeat;
    shuffleRef.current = shuffle;
    playTrackRef.current = playTrack;
  }, [queue, queueIndex, repeat, shuffle, playTrack]);

  const nextTrack = useCallback(async () => {
    const q = queueRef.current;
    if (!q.length) return;
    if (repeatRef.current === 'one') {
      audioEngine.seek(0);
      await audioEngine.play();
      return;
    }
    let nextIdx = queueIndexRef.current + 1;
    if (shuffleRef.current && q.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * q.length);
      } while (nextIdx === queueIndexRef.current);
    } else if (nextIdx >= q.length) {
      if (repeatRef.current === 'all') nextIdx = 0;
      else {
        audioEngine.pause();
        setIsPlaying(false);
        return;
      }
    }
    await playTrackRef.current(q[nextIdx]);
  }, []);

  const prevTrack = useCallback(async () => {
    if (audioEngine.getCurrentTime() > 3.5) {
      audioEngine.seek(0);
      return;
    }
    const q = queueRef.current;
    if (!q.length) return;
    let prevIdx = queueIndexRef.current - 1;
    if (prevIdx < 0) prevIdx = q.length - 1;
    await playTrackRef.current(q[prevIdx]);
  }, []);

  // Bind audio engine callbacks once
  useEffect(() => {
    audioEngine.bindCallbacks({
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
      },
      onEnded: () => {
        nextTrack();
      },
      onError: (msg) => {
        showToast(msg);
      },
      onPlayState: (playing) => {
        setIsPlaying(playing);
      },
    });
  }, [nextTrack, showToast]);

  const togglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (trending.length) await playTrack(trending[0], trending);
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
    } else {
      // If track has never been loaded into deck yet
      if (audioEngine.getDuration() === 0 && currentTrack.audioUrl) {
        await playTrack(currentTrack);
      } else if (currentTrack.source === 'local' && currentTrack.localFileKey && audioEngine.getDuration() === 0) {
        await playTrack(currentTrack);
      } else {
        await audioEngine.play();
      }
    }
  }, [currentTrack, isPlaying, playTrack, trending]);

  // Dominant color + Lyrics on track change
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }
    let cancelled = false;
    extractDominantColor(currentTrack.artwork).then((hex) => {
      if (!cancelled) setDominantColor(hex);
    });
    setLyricsLoading(true);
    fetchLyrics(currentTrack)
      .then((res) => {
        if (!cancelled) setLyrics(res);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    // Update browser MediaSession
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album,
          artwork: currentTrack.artwork ? [{ src: currentTrack.artwork, sizes: '512x512', type: 'image/jpeg' }] : [],
        });
        navigator.mediaSession.setActionHandler('play', () => togglePlay());
        navigator.mediaSession.setActionHandler('pause', () => togglePlay());
        navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
        navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      } catch {
        // ignore unsupported browser actions
      }
    }
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPlayerOpen(false);
        setRoute('search');
        return;
      }
      if (typing) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        audioEngine.seek(audioEngine.getCurrentTime() + 5);
      } else if (e.key === 'ArrowLeft') {
        audioEngine.seek(audioEngine.getCurrentTime() - 5);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'q') {
        setQueueOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        setShuffle((v) => !v);
      } else if (e.key.toLowerCase() === 'r') {
        setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
      } else if (e.key === 'Escape') {
        setQueueOpen(false);
        setPlayerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  const seek = useCallback((seconds: number) => {
    audioEngine.seek(seconds);
    setCurrentTime(seconds);
  }, []);

  const setVolume = useCallback((v: number) => {
    setVolumeState(v);
    if (v > 0 && muted) setMuted(false);
  }, [muted]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);
  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    []
  );

  const addToQueue = useCallback(
    (track: Track) => {
      registerTracks([track]);
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.title}" to queue`);
    },
    [registerTracks, showToast]
  );

  const playNext = useCallback(
    (track: Track) => {
      registerTracks([track]);
      setQueue((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, queueIndex + 1), 0, track);
        return copy;
      });
      showToast(`"${track.title}" will play next`);
    },
    [queueIndex, registerTracks, showToast]
  );

  const removeFromQueue = useCallback((idx: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== idx));
    setQueueIndex((cur) => (idx < cur ? cur - 1 : idx === cur ? Math.min(cur, Math.max(0, queue.length - 2)) : cur));
  }, [queue.length]);

  const clearQueue = useCallback(() => {
    if (currentTrack) {
      setQueue([currentTrack]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(-1);
    }
    showToast('Queue cleared');
  }, [currentTrack, showToast]);

  const isLiked = useCallback((id: string) => likedIds.includes(id), [likedIds]);
  const toggleLike = useCallback(
    (track: Track) => {
      registerTracks([track]);
      setLikedIds((prev) => {
        const exists = prev.includes(track.id);
        showToast(exists ? 'Removed from Liked' : 'Saved to Liked');
        return exists ? prev.filter((x) => x !== track.id) : [track.id, ...prev];
      });
    },
    [registerTracks, showToast]
  );

  const importFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|flac|wav|ogg|m4a|aac|opus)$/i.test(f.name));
      if (!list.length) {
        showToast('Please select audio files (MP3, FLAC, WAV, OGG, M4A).');
        return;
      }
      const imported: Track[] = [];
      for (const file of list) {
        const key = uid('local');
        await saveLocalAudioBlob(key, file);
        const url = URL.createObjectURL(file);
        const dur = await getAudioDurationFromUrl(url);
        const { title, artist } = cleanFileTitle(file.name);
        const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';
        imported.push({
          id: key,
          title,
          artist,
          album: 'Local Library',
          genre: 'Local',
          duration: dur || 180,
          artwork: makeFallbackCover(title, file.size),
          audioUrl: url,
          source: 'local',
          qualityBadge: ext,
          localFileKey: key,
          previewOnly: false,
        });
      }
      setLocalTracks((prev) => [...imported, ...prev]);
      showToast(`Imported ${imported.length} local track${imported.length > 1 ? 's' : ''}`);
      if (imported.length > 0 && !isPlaying) {
        playTrack(imported[0], [...imported, ...queue]);
      }
    },
    [isPlaying, playTrack, queue, showToast]
  );

  const removeLocalTrack = useCallback(
    async (track: Track) => {
      if (track.localFileKey) await deleteLocalAudioBlob(track.localFileKey).catch(() => {});
      setLocalTracks((prev) => prev.filter((t) => t.id !== track.id));
      setLikedIds((prev) => prev.filter((id) => id !== track.id));
      showToast('Removed local file');
    },
    [showToast]
  );

  const createPlaylist = useCallback(
    (name: string, description = '') => {
      const pl: Playlist = {
        id: uid('pl'),
        name: name.trim() || 'Untitled Playlist',
        description: description.trim(),
        trackIds: [],
        createdAt: Date.now(),
      };
      setPlaylists((prev) => [pl, ...prev]);
      showToast(`Created playlist "${pl.name}"`);
      return pl;
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      showToast('Playlist deleted');
    },
    [showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      registerTracks([track]);
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId && !p.trackIds.includes(track.id)
            ? { ...p, trackIds: [...p.trackIds, track.id], artwork: p.artwork || track.artwork }
            : p
        )
      );
      showToast(`Added "${track.title}" to playlist`);
    },
    [registerTracks, showToast]
  );

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) } : p))
    );
  }, []);

  const updateEq = useCallback((patch: Partial<EqSettings>) => setEq((prev) => ({ ...prev, ...patch })), []);
  const updateFx = useCallback((patch: Partial<FxSettings>) => setFx((prev) => ({ ...prev, ...patch })), []);
  const updateAppearance = useCallback(
    (patch: Partial<AppearanceSettings>) => setAppearance((prev) => ({ ...prev, ...patch })),
    []
  );
  const updateProfile = useCallback((patch: Partial<UserProfile>) => setProfile((prev) => ({ ...prev, ...patch })), []);

  const setCustomLyrics = useCallback(
    (trackId: string, lrc: string) => {
      const updateTrack = (t: Track) => (t.id === trackId ? { ...t, lyricsOverride: lrc } : t);
      setLocalTracks((prev) => prev.map(updateTrack));
      setCachedTracks((prev) => prev.map(updateTrack));
      setQueue((prev) => prev.map(updateTrack));
      if (currentTrack?.id === trackId) {
        fetchLyrics({ ...currentTrack, lyricsOverride: lrc }).then(setLyrics);
      }
      showToast('Lyrics saved');
    },
    [currentTrack, showToast]
  );

  return (
    <MochyContext.Provider
      value={{
        route,
        setRoute,
        playerOpen,
        setPlayerOpen,
        queueOpen,
        setQueueOpen,
        toast,
        showToast,
        catalog,
        localTracks,
        likedIds,
        playlists,
        recentIds,
        trending,
        discoverTracks,
        isLoadingCatalog,
        allTracksMap,
        queue,
        queueIndex,
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        muted,
        shuffle,
        repeat,
        dominantColor,
        lyrics,
        lyricsLoading,
        eq,
        fx,
        appearance,
        profile,
        listenHistory,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seek,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        addToQueue,
        playNext,
        removeFromQueue,
        clearQueue,
        toggleLike,
        isLiked,
        importFiles,
        removeLocalTrack,
        createPlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        updateEq,
        updateFx,
        updateAppearance,
        updateProfile,
        setCustomLyrics,
        refreshHome,
        registerTracks,
      }}
    >
      {children}
    </MochyContext.Provider>
  );
};

export function useMochy() {
  const ctx = useContext(MochyContext);
  if (!ctx) throw new Error('useMochy must be used within MochyProvider');
  return ctx;
}
