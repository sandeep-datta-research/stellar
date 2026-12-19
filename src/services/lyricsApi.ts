import { LyricLine, LyricWord, LyricsResult, Track } from '../types';

const TIME_TAG_RE = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(lrc: string, fallbackDuration = 240): LyricLine[] {
  const rows: { time: number; text: string }[] = [];
  const lines = lrc.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    TIME_TAG_RE.lastIndex = 0;
    const matches = [...line.matchAll(TIME_TAG_RE)];
    if (matches.length === 0) continue;
    const text = line.replace(TIME_TAG_RE, '').trim();
    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const fracRaw = m[3] || '0';
      const frac = fracRaw.length === 3 ? parseInt(fracRaw, 10) / 1000 : parseInt(fracRaw, 10) / 100;
      const time = mins * 60 + secs + frac;
      rows.push({ time, text });
    }
  }

  rows.sort((a, b) => a.time - b.time);

  return rows
    .filter((r) => r.text.length > 0)
    .map((r, idx, arr) => {
      const nextTime = arr[idx + 1]?.time ?? Math.max(r.time + 4.5, fallbackDuration);
      const span = Math.max(0.8, Math.min(9, nextTime - r.time));
      const tokens = r.text.split(/\s+/).filter(Boolean);
      const words: LyricWord[] = tokens.map((word, wi) => ({
        time: r.time + (wi / Math.max(1, tokens.length)) * span * 0.88,
        text: word,
      }));
      return {
        time: r.time,
        endTime: nextTime,
        text: r.text,
        words,
      };
    });
}

const lyricsCache = new Map<string, LyricsResult>();

interface LrcLibItem {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
  trackName?: string;
  artistName?: string;
}

export async function fetchLyrics(track: Track): Promise<LyricsResult> {
  if (track.lyricsOverride) {
    return {
      synced: parseLrc(track.lyricsOverride, track.duration),
      plain: track.lyricsOverride.replace(TIME_TAG_RE, '').trim(),
      source: 'Embedded / Custom',
    };
  }

  const cacheKey = `${track.artist.toLowerCase()}::${track.title.toLowerCase()}`;
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  try {
    const cleanTitle = track.title.replace(/\s*\((feat|ft|with|official|remix|remaster)[^)]*\)/gi, '').trim();
    const params = new URLSearchParams({
      artist_name: track.artist.split(',')[0].trim(),
      track_name: cleanTitle,
    });
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      signal: AbortSignal.timeout(5500),
    });

    if (res.ok) {
      const data = (await res.json()) as LrcLibItem;
      if (data.syncedLyrics || data.plainLyrics || data.instrumental) {
        const result: LyricsResult = {
          synced: data.syncedLyrics ? parseLrc(data.syncedLyrics, track.duration) : [],
          plain: data.plainLyrics || '',
          instrumental: Boolean(data.instrumental),
          source: 'LRCLIB',
        };
        lyricsCache.set(cacheKey, result);
        return result;
      }
    }

    // Fallback search query
    const sRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${track.artist.split(',')[0]} ${cleanTitle}`)}`,
      { signal: AbortSignal.timeout(5500) }
    );
    if (sRes.ok) {
      const items = (await sRes.json()) as LrcLibItem[];
      const match = items.find((i) => i.syncedLyrics) || items.find((i) => i.plainLyrics);
      if (match) {
        const result: LyricsResult = {
          synced: match.syncedLyrics ? parseLrc(match.syncedLyrics, track.duration) : [],
          plain: match.plainLyrics || '',
          instrumental: Boolean(match.instrumental),
          source: 'LRCLIB',
        };
        lyricsCache.set(cacheKey, result);
        return result;
      }
    }
    // Fallback to YouTube Music InnerTube lyrics for tracks missing on LRCLIB
    if (track.videoId) {
      const yRes = await fetch(`/api/ytm/lyrics?id=${encodeURIComponent(track.videoId)}`, {
        signal: AbortSignal.timeout(4500),
      });
      if (yRes.ok) {
        const yData = (await yRes.json()) as { plain?: string | null };
        if (yData.plain) {
          const result: LyricsResult = {
            synced: [],
            plain: yData.plain,
            source: 'YouTube Music',
          };
          lyricsCache.set(cacheKey, result);
          return result;
        }
      }
    }
  } catch {
    // offline or timeout
  }

  return { synced: [], plain: '', source: 'Unavailable' };
}
