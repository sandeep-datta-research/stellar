import { MoodItem, Track } from '../types';
import { makeFallbackCover } from '../utils';

export async function fetchHomeCatalog(): Promise<{ trending: Track[]; discover: Track[] }> {
  try {
    const res = await fetch('/api/home', { signal: AbortSignal.timeout(9000) });
    if (res.ok) {
      const data = (await res.json()) as { trending?: Track[]; discover?: Track[] };
      const norm = (list: Track[] = []) =>
        list.map((t) => ({ ...t, artwork: t.artwork || makeFallbackCover(t.title) }));
      const trending = norm(data.trending);
      const discover = norm(data.discover);
      if (trending.length > 0 || discover.length > 0) {
        return { trending, discover: discover.length ? discover : trending };
      }
    }
  } catch {
    // fallback below
  }
  const fallback = await searchItunesFallback('The Weeknd Dua Lipa Arijit Singh', 16);
  return { trending: fallback, discover: fallback.slice(4) };
}

export async function searchMusic(query: string): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
      signal: AbortSignal.timeout(9000),
    });
    if (res.ok) {
      const data = (await res.json()) as { tracks?: Track[] };
      const tracks = (data.tracks || []).map((t) => ({
        ...t,
        artwork: t.artwork || makeFallbackCover(t.title),
      }));
      if (tracks.length > 0) return tracks;
    }
  } catch {
    // fallback below
  }
  return searchItunesFallback(q, 18);
}

export async function fetchSuggestions(query: string): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const res = await fetch(`/api/suggestions?q=${encodeURIComponent(q)}`, {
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

async function searchItunesFallback(query: string, limit = 16): Promise<Track[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ItunesResult[] };
    return (data.results || [])
      .filter((r) => r.previewUrl && r.trackName)
      .map((r) => ({
        id: `itunes-${r.trackId}`,
        title: r.trackName!,
        artist: r.artistName || 'Unknown Artist',
        album: r.collectionName || 'Single',
        genre: r.primaryGenreName || 'Pop',
        duration: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : 30,
        artwork: r.artworkUrl100
          ? r.artworkUrl100.replace('100x100bb', '600x600bb')
          : makeFallbackCover(r.trackName!, r.trackId),
        audioUrl: r.previewUrl!,
        source: 'itunes' as const,
        explicit: r.trackExplicitness === 'explicit',
        releaseYear: r.releaseDate ? parseInt(r.releaseDate.slice(0, 4), 10) : undefined,
        previewOnly: true,
      }));
  } catch {
    return [];
  }
}

export const MOODS: MoodItem[] = [
  { id: 'chill', label: 'Chill', query: 'lofi chill late night', gradient: 'linear-gradient(135deg, #4b5563 0%, #1f2937 100%)', accent: '#94a3b8', covers: [] },
  { id: 'commute', label: 'Commute', query: 'drive highway hits', gradient: 'linear-gradient(135deg, #85702c 0%, #2b2411 100%)', accent: '#f5e27a', covers: [] },
  { id: 'energize', label: 'Energize', query: 'workout party electronic', gradient: 'linear-gradient(135deg, #6b6340 0%, #232118 100%)', accent: '#eab308', covers: [] },
  { id: 'feelgood', label: 'Feel good', query: 'feel good happy pop', gradient: 'linear-gradient(135deg, #42634c 0%, #16241b 100%)', accent: '#4ade80', covers: [] },
  { id: 'focus', label: 'Focus', query: 'instrumental piano study', gradient: 'linear-gradient(135deg, #4a4a50 0%, #1c1c20 100%)', accent: '#a1a1aa', covers: [] },
  { id: 'gaming', label: 'Gaming', query: 'phonk synthwave bass', gradient: 'linear-gradient(135deg, #3b3d54 0%, #161722 100%)', accent: '#818cf8', covers: [] },
  { id: 'party', label: 'Party', query: 'dance club bollywood hits', gradient: 'linear-gradient(135deg, #5c4b75 0%, #211a2c 100%)', accent: '#c084fc', covers: [] },
  { id: 'romance', label: 'Romance', query: 'romantic love songs', gradient: 'linear-gradient(135deg, #6b3838 0%, #291616 100%)', accent: '#fb7185', covers: [] },
  { id: 'sad', label: 'Sad', query: 'sad soulful acoustic', gradient: 'linear-gradient(135deg, #4d4843 0%, #1f1d1b 100%)', accent: '#d6d3d1', covers: [] },
  { id: 'sleep', label: 'Sleep', query: 'soft peaceful ambient', gradient: 'linear-gradient(135deg, #463a68 0%, #1b1629 100%)', accent: '#a78bfa', covers: [] },
];

/** Built-in offline demo track generator (gentle ambient chord WAV blob) so audio plays even offline. */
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
    [220, 261.63, 329.63, 392],
    [174.61, 220, 261.63, 329.63],
    [130.81, 196, 246.94, 329.63],
    [196, 246.94, 293.66, 392],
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
    id: 'synth-stellar-midnight',
    title: 'Midnight Warmth (Demo Synth)',
    artist: 'Stellar Audio Lab',
    album: 'Offline Test Signal',
    genre: 'Ambient',
    duration,
    artwork: makeFallbackCover('Stellar', 42),
    audioUrl,
    source: 'synth',
    lyricsOverride: `[00:00.00]Welcome to Stellar Music Player
[00:04.20]Built with Web Audio DSP & style
[00:08.50]Try the 10-band EQ or 8D Audio in Audio Lab
[00:13.00]Switch between Desktop, Flagship, Turntable & iPod
[00:18.00]Import local MP3 or FLAC files in Library anytime`,
  };
}
