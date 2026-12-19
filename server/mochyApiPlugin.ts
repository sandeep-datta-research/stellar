import type { Plugin, Connect } from 'vite';
import { Innertube } from 'youtubei.js';
import forge from 'node-forge';
import { Readable } from 'node:stream';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
const JIOSAAVN_API = 'https://www.jiosaavn.com/api.php';
const JIOSAAVN_KEY = '38346591';

interface ApiTrack {
  id: string;
  videoId?: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number;
  artwork: string;
  audioUrl: string;
  source: 'ytm' | 'jiosaavn';
  qualityBadge: string;
  previewOnly: boolean;
  explicit?: boolean;
}

let ytPromise: Promise<Innertube> | null = null;
function getYt(): Promise<Innertube> {
  if (!ytPromise) {
    ytPromise = Innertube.create({ retrieve_player: false }).catch((err) => {
      ytPromise = null;
      throw err;
    });
  }
  return ytPromise;
}

const streamCache = new Map<string, { url: string; contentType: string; expiresAt: number }>();

function cacheStream(key: string, url: string, contentType = 'audio/mp4') {
  streamCache.set(key, { url, contentType, expiresAt: Date.now() + 40 * 60 * 1000 });
}

function getCachedStream(key: string) {
  const entry = streamCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    streamCache.delete(key);
    return null;
  }
  return entry;
}

function upgradeThumb(url?: string): string {
  if (!url) return '';
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/, '=w600-h600-l90-rj');
  }
  if (url.includes('saavncdn.com')) {
    return url.replace(/_(50x50|150x150)\./, '_500x500.');
  }
  return url;
}

function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

function decryptJioSaavnUrl(encrypted: string): string | null {
  try {
    const decipher = forge.cipher.createDecipher('DES-ECB', forge.util.createBuffer(JIOSAAVN_KEY, 'raw'));
    decipher.start();
    decipher.update(forge.util.createBuffer(forge.util.decode64(encrypted.trim())));
    decipher.finish();
    const out = decipher.output.toString().trim();
    return out.startsWith('http') ? out : null;
  } catch {
    return null;
  }
}

async function resolveBestJioSaavnUrl(encrypted: string): Promise<{ url: string; kbps: string } | null> {
  const orig = decryptJioSaavnUrl(encrypted);
  if (!orig) return null;
  const match = orig.match(/_(12|48|96|160|320)\.(mp4|m4a|aac|mp3)/i);
  if (!match) return { url: orig, kbps: 'AAC' };

  for (const kbps of ['320', '160']) {
    const candidate = orig.replace(/_(12|48|96|160|320)\.(mp4|m4a|aac|mp3)/i, `_${kbps}.$2`);
    if (candidate === orig) return { url: orig, kbps };
    try {
      const probe = await fetch(candidate, {
        headers: { 'User-Agent': UA, Range: 'bytes=0-1' },
        signal: AbortSignal.timeout(2200),
      });
      if (probe.ok || probe.status === 206) {
        return { url: candidate, kbps };
      }
    } catch {
      // try next bitrate
    }
  }
  return { url: orig, kbps: match[1] };
}

function parseDurationText(text?: string): number {
  if (!text) return 0;
  const parts = text.split(':').map((n) => parseInt(n, 10));
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

async function searchYtm(query: string, limit = 18): Promise<ApiTrack[]> {
  const yt = await getYt();
  const res = await yt.music.search(query, { type: 'song' });
  const rawSongs = (res as unknown as { songs?: { contents?: unknown[] } }).songs?.contents || [];
  const tracks: ApiTrack[] = [];

  for (const raw of rawSongs.slice(0, limit)) {
    const item = raw as {
      id?: string;
      title?: string;
      artists?: { name?: string }[];
      album?: { name?: string };
      duration?: { seconds?: number; text?: string };
      thumbnail?: { contents?: { url?: string }[] };
      explicit?: boolean;
    };
    if (!item?.id || !item?.title) continue;
    const thumbs = item.thumbnail?.contents || [];
    const bestThumb = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '';
    const dur = item.duration?.seconds || parseDurationText(item.duration?.text) || 0;
    tracks.push({
      id: `ytm-${item.id}`,
      videoId: item.id,
      title: item.title,
      artist: (item.artists || []).map((a) => a.name).filter(Boolean).join(', ') || 'YouTube Music',
      album: item.album?.name || 'YouTube Music',
      genre: 'YouTube Music',
      duration: dur,
      artwork: upgradeThumb(bestThumb),
      audioUrl: `/api/stream?source=ytm&id=${encodeURIComponent(item.id)}`,
      source: 'ytm',
      qualityBadge: 'YTM',
      previewOnly: false,
      explicit: Boolean(item.explicit),
    });
  }

  // Fallback to video search if songs shelf was empty
  if (tracks.length < 4) {
    try {
      const vres = await yt.music.search(query, { type: 'video' });
      const rawVideos = (vres as unknown as { videos?: { contents?: unknown[] } }).videos?.contents || [];
      for (const raw of rawVideos.slice(0, Math.max(0, limit - tracks.length))) {
        const item = raw as {
          id?: string;
          title?: string;
          authors?: { name?: string }[];
          artists?: { name?: string }[];
          duration?: { seconds?: number; text?: string };
          thumbnail?: { contents?: { url?: string }[] };
        };
        if (!item?.id || !item?.title) continue;
        if (tracks.some((t) => t.videoId === item.id)) continue;
        const thumbs = item.thumbnail?.contents || [];
        const bestThumb = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '';
        tracks.push({
          id: `ytm-${item.id}`,
          videoId: item.id,
          title: item.title,
          artist:
            (item.artists || item.authors || []).map((a) => a.name).filter(Boolean).join(', ') || 'YouTube Music',
          album: 'YouTube Video',
          genre: 'YouTube Music',
          duration: item.duration?.seconds || parseDurationText(item.duration?.text) || 0,
          artwork: upgradeThumb(bestThumb),
          audioUrl: `/api/stream?source=ytm&id=${encodeURIComponent(item.id)}`,
          source: 'ytm',
          qualityBadge: 'YTM',
          previewOnly: false,
        });
      }
    } catch {
      // ignore video fallback errors
    }
  }

  return tracks;
}

async function searchJioSaavn(query: string, limit = 12): Promise<ApiTrack[]> {
  try {
    const url = `${JIOSAAVN_API}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=android&p=1&n=${limit}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': UA, Cookie: 'explicit_content=1' },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: {
        id?: string;
        title?: string;
        image?: string;
        language?: string;
        explicit_content?: string;
        more_info?: {
          encrypted_media_url?: string;
          album?: string;
          duration?: string;
          '320kbps'?: string;
          artistMap?: { primary_artists?: { name?: string }[] };
        };
      }[];
    };
    const out: ApiTrack[] = [];
    for (const s of json.results || []) {
      const enc = s.more_info?.encrypted_media_url;
      if (!s.id || !s.title || !enc) continue;
      const artists = (s.more_info?.artistMap?.primary_artists || []).map((a) => unescapeHtml(a.name || '')).filter(Boolean);
      const is320 = String(s.more_info?.['320kbps'] || '').toLowerCase() === 'true';
      out.push({
        id: `saavn-${s.id}`,
        title: unescapeHtml(s.title),
        artist: artists.join(', ') || 'JioSaavn',
        album: unescapeHtml(s.more_info?.album || 'Single'),
        genre: s.language ? s.language.charAt(0).toUpperCase() + s.language.slice(1) : 'Pop',
        duration: parseInt(s.more_info?.duration || '0', 10) || 0,
        artwork: upgradeThumb(s.image),
        audioUrl: `/api/stream?source=jiosaavn&enc=${encodeURIComponent(enc)}`,
        source: 'jiosaavn',
        qualityBadge: is320 ? '320K' : 'AAC',
        previewOnly: false,
        explicit: s.explicit_content === '1',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function resolveYtmStreamUrl(videoId: string): Promise<{ url: string; contentType: string } | null> {
  const cached = getCachedStream(`ytm:${videoId}`);
  if (cached) return cached;

  const yt = await getYt();
  for (const client of ['IOS', 'ANDROID', 'MWEB', 'TV'] as const) {
    try {
      const info = await yt.getBasicInfo(videoId, { client });
      const fmt = info.chooseFormat({ type: 'audio', quality: 'best' });
      const url = fmt?.url;
      if (url) {
        const mime = (fmt.mime_type || 'audio/mp4').split(';')[0];
        // Quick range probe to make sure YouTube didn't return a 403 link
        const probe = await fetch(url, {
          headers: { 'User-Agent': UA, Range: 'bytes=0-1' },
          signal: AbortSignal.timeout(3000),
        });
        if (probe.ok || probe.status === 206) {
          cacheStream(`ytm:${videoId}`, url, mime);
          return { url, contentType: mime };
        }
      }
    } catch {
      // try next client
    }
  }
  return null;
}

async function fetchYtmLyrics(videoId: string): Promise<string | null> {
  try {
    const yt = await getYt();
    const lyrics = await yt.music.getLyrics(videoId);
    return lyrics?.description?.toString() || null;
  } catch {
    return null;
  }
}

function sendJson(res: any, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function attachRoutes(middlewares: Connect.Server) {
  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/')) return next();

    const parsed = new URL(rawUrl, 'http://127.0.0.1');
    const path = parsed.pathname;

    try {
      // Health check
      if (path === '/api/health') {
        return sendJson(res, 200, { ok: true, engines: ['ytm-innertube', 'jiosaavn'] });
      }

      // YouTube Music Home / Trending
      if (path === '/api/ytm/home') {
        const [globalHits, chillHits] = await Promise.all([
          searchYtm('top global songs 2025 2026 hits', 14),
          searchYtm('lofi chill electronic pop hits', 12),
        ]);
        return sendJson(res, 200, { trending: globalHits, discover: chillHits });
      }

      // YouTube Music Search
      if (path === '/api/ytm/search') {
        const q = parsed.searchParams.get('q')?.trim() || '';
        if (!q) return sendJson(res, 200, { tracks: [] });
        const tracks = await searchYtm(q, 20);
        return sendJson(res, 200, { tracks });
      }

      // Autocomplete Suggestions
      if (path === '/api/ytm/suggestions') {
        const q = parsed.searchParams.get('q')?.trim() || '';
        if (!q) return sendJson(res, 200, { suggestions: [] });
        const yt = await getYt();
        const groups = await yt.music.getSearchSuggestions(q);
        const suggestions: string[] = [];
        for (const g of groups || []) {
          const items = (g as unknown as { contents?: { suggestion?: { toString: () => string } }[] }).contents || [];
          for (const item of items) {
            const text = item.suggestion?.toString?.();
            if (text && !suggestions.includes(text)) suggestions.push(text);
          }
        }
        return sendJson(res, 200, { suggestions: suggestions.slice(0, 8) });
      }

      // YouTube Music Lyrics fallback
      if (path === '/api/ytm/lyrics') {
        const id = parsed.searchParams.get('id')?.trim() || '';
        if (!id) return sendJson(res, 200, { plain: null });
        const plain = await fetchYtmLyrics(id);
        return sendJson(res, 200, { plain });
      }

      // JioSaavn direct search
      if (path === '/api/jiosaavn/search') {
        const q = parsed.searchParams.get('q')?.trim() || '';
        if (!q) return sendJson(res, 200, { tracks: [] });
        const tracks = await searchJioSaavn(q, 16);
        return sendJson(res, 200, { tracks });
      }

      // Stream proxy with HTTP Range support (enables seeking + full Web Audio API DSP)
      if (path === '/api/stream') {
        const source = parsed.searchParams.get('source') || 'ytm';
        const videoId = parsed.searchParams.get('id') || '';
        const enc = parsed.searchParams.get('enc') || '';
        const fallbackTitle = parsed.searchParams.get('q') || '';

        let target: { url: string; contentType: string } | null = null;

        if (source === 'ytm' && videoId) {
          target = await resolveYtmStreamUrl(videoId);
          // Automatic JioSaavn fallback if YouTube blocks a specific track
          if (!target && fallbackTitle) {
            const alt = await searchJioSaavn(fallbackTitle, 3);
            if (alt[0]?.audioUrl) {
              const altUrl = new URL(alt[0].audioUrl, 'http://127.0.0.1');
              const altEnc = altUrl.searchParams.get('enc');
              if (altEnc) {
                const resolved = await resolveBestJioSaavnUrl(altEnc);
                if (resolved) target = { url: resolved.url, contentType: 'audio/mp4' };
              }
            }
          }
        } else if (source === 'jiosaavn' && enc) {
          const cached = getCachedStream(`saavn:${enc.slice(0, 48)}`);
          if (cached) {
            target = cached;
          } else {
            const resolved = await resolveBestJioSaavnUrl(enc);
            if (resolved) {
              target = { url: resolved.url, contentType: 'audio/mp4' };
              cacheStream(`saavn:${enc.slice(0, 48)}`, resolved.url, 'audio/mp4');
            }
          }
        }

        if (!target) {
          return sendJson(res, 404, { error: 'Could not resolve playable audio stream' });
        }

        // Bounded chunked Range forwarding — YouTube's googlevideo CDN rejects open-ended `bytes=0-`
        // or full-file fetches with 403, so we always request bounded chunks (like Mochy's ChunkedStream).
        const CHUNK_SIZE = 512 * 1024; // 512 KB per upstream chunk
        const rangeHeader = req.headers.range ? String(req.headers.range) : '';
        let reqStart = 0;
        let reqEnd: number | null = null;
        const m = rangeHeader.match(/bytes=(\d*)-(\d*)/i);
        if (m) {
          reqStart = m[1] ? parseInt(m[1], 10) : 0;
          reqEnd = m[2] ? parseInt(m[2], 10) : null;
        }
        const boundedEnd = reqEnd !== null ? Math.min(reqEnd, reqStart + CHUNK_SIZE - 1) : reqStart + CHUNK_SIZE - 1;

        const upstreamHeaders: Record<string, string> = {
          'User-Agent': UA,
          Range: `bytes=${reqStart}-${boundedEnd}`,
        };

        let upstream = await fetch(target.url, { headers: upstreamHeaders });

        // If YouTube rejects even bounded range, evict cache & fall back to JioSaavn 320K/160K AAC
        if ((!upstream.ok && upstream.status !== 206) && source === 'ytm') {
          streamCache.delete(`ytm:${videoId}`);
          if (fallbackTitle) {
            const alt = await searchJioSaavn(fallbackTitle, 3);
            if (alt[0]?.audioUrl) {
              const altUrl = new URL(alt[0].audioUrl, 'http://127.0.0.1');
              const altEnc = altUrl.searchParams.get('enc');
              if (altEnc) {
                const resolved = await resolveBestJioSaavnUrl(altEnc);
                if (resolved) {
                  target = { url: resolved.url, contentType: 'audio/mp4' };
                  upstream = await fetch(target.url, { headers: upstreamHeaders });
                }
              }
            }
          }
        }

        if (!upstream.ok && upstream.status !== 206) {
          return sendJson(res, upstream.status, { error: 'Upstream stream rejected request' });
        }

        res.statusCode = 206;
        res.setHeader('Content-Type', upstream.headers.get('content-type') || target.contentType);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'no-store');
        const contentLen = upstream.headers.get('content-length');
        if (contentLen) res.setHeader('Content-Length', contentLen);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) res.setHeader('Content-Range', contentRange);

        if (!upstream.body) {
          res.end();
          return;
        }
        const nodeStream = Readable.fromWeb(upstream.body as any);
        req.on('close', () => {
          nodeStream.destroy();
        });
        nodeStream.pipe(res);
        return;
      }

      return sendJson(res, 404, { error: 'Unknown API route' });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
    }
  });
}

export function mochyApiPlugin(): Plugin {
  return {
    name: 'mochy-innertube-api',
    configureServer(server) {
      attachRoutes(server.middlewares);
    },
    configurePreviewServer(server) {
      attachRoutes(server.middlewares);
    },
  };
}
