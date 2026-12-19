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
  duration?: number;
}

function cleanTrackTitle(raw: string): string {
  return raw
    .replace(/\s*\((from|feat\.?|ft\.?|with|official|video|audio|lyric|remix|remaster|slowed|reverb|lofi|sped\s*up|trending|acoustic|instrumental|version|edit|flip|cover)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\s*[-–—|]\s*(trending|slowed|reverb|lofi|sped\s*up|official|from|remix|acoustic|instrumental).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestLrcMatch(items: LrcLibItem[], track: Track, cleanTitle: string): LrcLibItem | null {
  if (!items.length) return null;
  const targetTitle = cleanTitle.toLowerCase();
  const artistTokens = track.artist
    .toLowerCase()
    .split(/[,/&]|feat\.?|ft\.?/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  let best: LrcLibItem | null = null;
  let bestScore = -1;

  for (const item of items) {
    if (!item.syncedLyrics && !item.plainLyrics && !item.instrumental) continue;
    let score = 0;
    const itemTitle = (item.trackName || '').toLowerCase();
    const itemArtist = (item.artistName || '').toLowerCase();

    if (itemTitle === targetTitle) score += 60;
    else if (itemTitle.includes(targetTitle) || targetTitle.includes(itemTitle)) score += 28;

    let artistMatched = false;
    for (const tok of artistTokens) {
      if (itemArtist.includes(tok)) {
        score += 32;
        artistMatched = true;
      }
    }
    if (!artistMatched && artistTokens.length > 0 && itemTitle !== targetTitle) {
      score -= 10;
    }

    if (item.syncedLyrics) score += 25;
    if (track.duration > 0 && item.duration) {
      const diff = Math.abs(track.duration - item.duration);
      if (diff <= 3) score += 18;
      else if (diff <= 10) score += 10;
      else if (diff > 45) score -= 12;
    }

    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return bestScore >= 20 ? best : null;
}

export async function fetchLyrics(track: Track): Promise<LyricsResult> {
  if (track.lyricsOverride) {
    return {
      synced: parseLrc(track.lyricsOverride, track.duration),
      plain: track.lyricsOverride.replace(TIME_TAG_RE, '').trim(),
      source: 'Custom',
    };
  }

  const cleanTitle = cleanTrackTitle(track.title) || track.title.trim();
  const cacheKey = `${cleanTitle.toLowerCase()}::${track.artist.toLowerCase()}`;
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  try {
    // 1. Artist-agnostic track_name search avoids 404s when composers/lyricists are listed first
    const byTrackRes = await fetch(
      `https://lrclib.net/api/search?track_name=${encodeURIComponent(cleanTitle)}`,
      { signal: AbortSignal.timeout(5500) }
    );
    if (byTrackRes.ok) {
      const items = (await byTrackRes.json()) as LrcLibItem[];
      const match = pickBestLrcMatch(items, track, cleanTitle);
      if (match) {
        const result: LyricsResult = {
          synced: match.syncedLyrics ? parseLrc(match.syncedLyrics, track.duration) : [],
          plain: match.plainLyrics || '',
          instrumental: Boolean(match.instrumental),
          source: 'Synced',
        };
        lyricsCache.set(cacheKey, result);
        return result;
      }
    }

    // 2. Looser full-text search
    const qRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${track.artist.split(',')[0].trim()}`)}`,
      { signal: AbortSignal.timeout(5500) }
    );
    if (qRes.ok) {
      const items = (await qRes.json()) as LrcLibItem[];
      const match = pickBestLrcMatch(items, track, cleanTitle);
      if (match) {
        const result: LyricsResult = {
          synced: match.syncedLyrics ? parseLrc(match.syncedLyrics, track.duration) : [],
          plain: match.plainLyrics || '',
          instrumental: Boolean(match.instrumental),
          source: 'Synced',
        };
        lyricsCache.set(cacheKey, result);
        return result;
      }
    }

    // 3. Fallback to built-in JioSaavn lyrics if available
    if (track.source === 'jiosaavn' && track.id.startsWith('saavn-')) {
      const saavnId = track.id.slice('saavn-'.length);
      const sRes = await fetch(`/api/lyrics?id=${encodeURIComponent(saavnId)}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (sRes.ok) {
        const data = (await sRes.json()) as { plain?: string | null };
        if (data.plain) {
          const result: LyricsResult = {
            synced: [],
            plain: data.plain,
            source: 'Lyrics',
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
