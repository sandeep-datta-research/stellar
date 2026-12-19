import { MoodItem, SearchSourceFilter, Track } from '../types';
import { makeFallbackCover } from '../utils';

export async function searchYtm(query: string): Promise<Track[]> {
  try {
    const res = await fetch(`/api/ytm/search?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { tracks?: Track[] };
    return (data.tracks || []).map((t) => ({
      ...t,
      artwork: t.artwork || makeFallbackCover(t.title),
      audioUrl: `${t.audioUrl}&q=${encodeURIComponent(`${t.title} ${t.artist}`)}`,
    }));
  } catch {
    return [];
  }
}

export async function searchJioSaavn(query: string): Promise<Track[]> {
  try {
    const res = await fetch(`/api/jiosaavn/search?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { tracks?: Track[] };
    return (data.tracks || []).map((t) => ({
      ...t,
      artwork: t.artwork || makeFallbackCover(t.title),
    }));
  } catch {
    return [];
  }
}

export async function fetchYtmHome(): Promise<{ trending: Track[]; discover: Track[] }> {
  try {
    const res = await fetch('/api/ytm/home', { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { trending: [], discover: [] };
    const data = (await res.json()) as { trending?: Track[]; discover?: Track[] };
    const norm = (list: Track[] = []) =>
      list.map((t) => ({
        ...t,
        artwork: t.artwork || makeFallbackCover(t.title),
        audioUrl: t.source === 'ytm' ? `${t.audioUrl}&q=${encodeURIComponent(`${t.title} ${t.artist}`)}` : t.audioUrl,
      }));
    return { trending: norm(data.trending), discover: norm(data.discover) };
  } catch {
    return { trending: [], discover: [] };
  }
}

export async function fetchYtmSuggestions(query: string): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const res = await fetch(`/api/ytm/suggestions?q=${encodeURIComponent(q)}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { suggestions?: string[] };
    return data.suggestions || [];
  } catch {
    return [];
  }
}

interface ItunesResult {
  trackId: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackExplicitness?: string;
  releaseDate?: string;
}

interface AudiusTrack {
  id: string;
  title: string;
  genre?: string;
  duration: number;
  artwork?: { '480x480'?: string; '1000x1000'?: string; '150x150'?: string };
  user?: { name?: string };
  release_date?: string;
}

let cachedAudiusHost: string | null = null;

async function getAudiusHost(): Promise<string> {
  if (cachedAudiusHost) return cachedAudiusHost;
  try {
    const res = await fetch('https://api.audius.co', { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error('audius discovery failed');
    const json = (await res.json()) as { data?: string[] };
    const host = json.data?.[0];
    if (host) {
      cachedAudiusHost = host.replace(/\/$/, '');
      return cachedAudiusHost;
    }
  } catch {
    // fallback host
  }
  cachedAudiusHost = 'https://discoveryprovider.audius.co';
  return cachedAudiusHost;
}

function mapItunesTrack(r: ItunesResult): Track | null {
  if (!r.previewUrl || !r.trackName) return null;
  const art = r.artworkUrl100
    ? r.artworkUrl100.replace('100x100bb', '600x600bb')
    : makeFallbackCover(r.trackName, r.trackId);
  return {
    id: `itunes-${r.trackId}`,
    title: r.trackName,
    artist: r.artistName || 'Unknown Artist',
    album: r.collectionName || 'Single',
    genre: r.primaryGenreName || 'Pop',
    duration: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : 30,
    artwork: art,
    audioUrl: r.previewUrl,
    source: 'itunes',
    qualityBadge: 'AAC',
    explicit: r.trackExplicitness === 'explicit',
    releaseYear: r.releaseDate ? parseInt(r.releaseDate.slice(0, 4), 10) : undefined,
    previewOnly: true,
  };
}

export async function searchItunes(query: string, limit = 18): Promise<Track[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ItunesResult[] };
    return (data.results || []).map(mapItunesTrack).filter((t): t is Track => t !== null);
  } catch {
    return [];
  }
}

export async function searchAudius(query: string, limit = 12): Promise<Track[]> {
  try {
    const host = await getAudiusHost();
    const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=mochy_music_web&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusTrack[] };
    return (json.data || []).map((t) => ({
      id: `audius-${t.id}`,
      title: t.title,
      artist: t.user?.name || 'Audius Artist',
      album: 'Audius Open Stream',
      genre: t.genre || 'Electronic',
      duration: t.duration || 180,
      artwork: t.artwork?.['480x480'] || t.artwork?.['1000x1000'] || makeFallbackCover(t.title),
      audioUrl: `${host}/v1/tracks/${t.id}/stream?app_name=mochy_music_web`,
      source: 'audius' as const,
      qualityBadge: 'FULL',
      releaseYear: t.release_date ? parseInt(t.release_date.slice(0, 4), 10) : undefined,
      previewOnly: false,
    }));
  } catch {
    return [];
  }
}

export async function fetchAudiusTrending(limit = 12): Promise<Track[]> {
  try {
    const host = await getAudiusHost();
    const url = `${host}/v1/tracks/trending?app_name=mochy_music_web&time=week&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusTrack[] };
    return (json.data || []).map((t) => ({
      id: `audius-${t.id}`,
      title: t.title,
      artist: t.user?.name || 'Audius Artist',
      album: 'Trending on Audius',
      genre: t.genre || 'Electronic',
      duration: t.duration || 180,
      artwork: t.artwork?.['480x480'] || t.artwork?.['1000x1000'] || makeFallbackCover(t.title),
      audioUrl: `${host}/v1/tracks/${t.id}/stream?app_name=mochy_music_web`,
      source: 'audius' as const,
      qualityBadge: 'FULL',
      previewOnly: false,
    }));
  } catch {
    return [];
  }
}

export async function searchAllSources(
  query: string,
  filter: SearchSourceFilter = 'all'
): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  if (filter === 'ytm') return searchYtm(q);
  if (filter === 'jiosaavn') return searchJioSaavn(q);
  if (filter === 'itunes') return searchItunes(q, 24);
  if (filter === 'audius') return searchAudius(q, 20);
  // Default: YouTube Music (InnerTube) FIRST + JioSaavn 320K AAC + fallback to Audius/iTunes if backend unavailable
  const [ytm, saavn] = await Promise.all([searchYtm(q), searchJioSaavn(q)]);
  if (ytm.length > 0 || saavn.length > 0) {
    return [...ytm, ...saavn];
  }
  const [audius, itunes] = await Promise.all([searchAudius(q, 10), searchItunes(q, 16)]);
  return [...audius, ...itunes];
}

export const MOODS: MoodItem[] = [
  { id: 'chill', label: 'Chill', query: 'lofi chill late night', gradient: 'linear-gradient(135deg, #4b5563 0%, #1f2937 100%)', accent: '#94a3b8', covers: [] },
  { id: 'commute', label: 'Commute', query: 'indie pop drive', gradient: 'linear-gradient(135deg, #85702c 0%, #2b2411 100%)', accent: '#f5e27a', covers: [] },
  { id: 'energize', label: 'Energize', query: 'electronic workout edm', gradient: 'linear-gradient(135deg, #6b6340 0%, #232118 100%)', accent: '#eab308', covers: [] },
  { id: 'feelgood', label: 'Feel good', query: 'feel good sunshine pop', gradient: 'linear-gradient(135deg, #42634c 0%, #16241b 100%)', accent: '#4ade80', covers: [] },
  { id: 'focus', label: 'Focus', query: 'ambient piano study', gradient: 'linear-gradient(135deg, #4a4a50 0%, #1c1c20 100%)', accent: '#a1a1aa', covers: [] },
  { id: 'gaming', label: 'Gaming', query: 'synthwave cyberpunk bass', gradient: 'linear-gradient(135deg, #3b3d54 0%, #161722 100%)', accent: '#818cf8', covers: [] },
  { id: 'party', label: 'Party', query: 'dance house club hits', gradient: 'linear-gradient(135deg, #5c4b75 0%, #211a2c 100%)', accent: '#c084fc', covers: [] },
  { id: 'romance', label: 'Romance', query: 'rnb slow love', gradient: 'linear-gradient(135deg, #6b3838 0%, #291616 100%)', accent: '#fb7185', covers: [] },
  { id: 'sad', label: 'Sad', query: 'sad acoustic ballad', gradient: 'linear-gradient(135deg, #4d4843 0%, #1f1d1b 100%)', accent: '#d6d3d1', covers: [] },
  { id: 'sleep', label: 'Sleep', query: 'sleep peaceful ambient', gradient: 'linear-gradient(135deg, #463a68 0%, #1b1629 100%)', accent: '#a78bfa', covers: [] },
];

/** Built-in offline demo track generator (creates a real gentle ambient chord WAV blob) so audio works even offline. */
export function generateOfflineDemoTrack(): Track {
  const sampleRate = 22050;
  const duration = 24;
  const numSamples = sampleRate * duration;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const chords = [
    [220, 261.63, 329.63, 392], // Am7
    [174.61, 220, 261.63, 329.63], // Fmaj7
    [130.81, 196, 246.94, 329.63], // Cmaj7
    [196, 246.94, 293.66, 392], // G
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / 6) % chords.length;
    const localT = t % 6;
    const env = Math.sin(Math.min(1, localT / 0.8) * Math.PI * 0.5) * Math.exp(-Math.max(0, localT - 0.8) * 0.28);
    let sample = 0;
    for (const freq of chords[chordIdx]) {
      sample += Math.sin(2 * Math.PI * freq * t) * 0.16;
      sample += Math.sin(2 * Math.PI * (freq * 2) * t) * 0.03;
    }
    const val = Math.max(-1, Math.min(1, sample * env * 0.7));
    view.setInt16(44 + i * 2, val * 32767, true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const audioUrl = URL.createObjectURL(blob);
  return {
    id: 'synth-mochy-midnight',
    title: 'Midnight Warmth (Demo Synth)',
    artist: 'Stellar Audio Lab',
    album: 'Offline Test Signal',
    genre: 'Ambient',
    duration,
    artwork: makeFallbackCover('Stellar', 42),
    audioUrl,
    source: 'synth',
    qualityBadge: 'WAV',
    lyricsOverride: `[00:00.00]Welcome to Stellar Music Player
[00:04.20]Built with Web Audio DSP & style
[00:08.50]Try the 10-band EQ or 8D Audio in Audio Lab
[00:13.00]Switch between Desktop, Flagship, Turntable & iPod
[00:18.00]Import local MP3 or FLAC files in Library anytime`,
  };
}
