export type TrackSource = 'ytm' | 'jiosaavn' | 'itunes' | 'audius' | 'local' | 'synth';
export type SearchSourceFilter = 'all' | 'ytm' | 'jiosaavn' | 'audius' | 'itunes';

export interface Track {
  id: string;
  videoId?: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number; // seconds
  artwork: string;
  audioUrl: string;
  source: TrackSource;
  qualityBadge?: string; // e.g. 'AAC', 'FLAC', 'MP3', 'OPEN'
  explicit?: boolean;
  releaseYear?: number;
  previewOnly?: boolean;
  localFileKey?: string;
  accentColor?: string;
  lyricsOverride?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  artwork?: string;
}

export interface LyricWord {
  time: number;
  text: string;
}

export interface LyricLine {
  time: number; // seconds
  endTime: number;
  text: string;
  words?: LyricWord[];
}

export interface LyricsResult {
  synced: LyricLine[];
  plain: string;
  source: string;
  instrumental?: boolean;
}

export type PlayerStyle = 'desktop' | 'flagship' | 'turntable' | 'ipod';
export type BlurLevel = 'off' | 'low' | 'high';
export type RepeatMode = 'off' | 'all' | 'one';
export type ReverbPreset = 'off' | 'studio' | 'room' | 'hall' | 'cathedral' | 'plate';

export interface EqSettings {
  enabled: boolean;
  preset: string;
  bands: number[]; // 10 bands in dB (-12 to +12)
  preamp: number;
}

export interface FxSettings {
  eightDEnabled: boolean;
  eightDSpeed: number; // 0.05 to 1.0 Hz
  eightDDepth: number; // 0 to 1
  spatialEnabled: boolean;
  spatialWidth: number; // 0 to 1
  reverbPreset: ReverbPreset;
  reverbMix: number; // 0 to 1
  bassBoost: number; // 0 to 12 dB
  clarity: number; // 0 to 12 dB
  playbackRate: number; // 0.5 to 2.0
  crossfadeSec: number; // 0 to 10
  preservePitch: boolean;
  normalize: boolean;
}

export interface AppearanceSettings {
  coverRadius: number; // 0 to 36 px
  blurLevel: BlurLevel;
  accentColor: string;
  animationSpeed: 'normal' | 'snappy' | 'reduced';
  playerStyle: PlayerStyle;
  lyricsSize: number; // 0.85 to 1.4
  showQualityBadge: boolean;
  defaultSource: SearchSourceFilter;
}

export interface UserProfile {
  name: string;
  handle: string;
  joinedAt: string;
  avatarDataUrl?: string;
}

export interface ListenEvent {
  trackId: string;
  title: string;
  artist: string;
  genre: string;
  seconds: number;
  timestamp: number;
  month: number; // 0..11
}

export type AppRoute =
  | 'home'
  | 'search'
  | 'library'
  | 'settings'
  | 'audiolab'
  | 'customize'
  | 'styles'
  | 'stats'
  | 'profile'
  | 'about';

export interface MoodItem {
  id: string;
  label: string;
  query: string;
  gradient: string;
  accent: string;
  covers: string[];
}
