import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import forge from 'node-forge';
import { Readable } from 'node:stream';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
const JIOSAAVN_API = 'https://www.jiosaavn.com/api.php';
const JIOSAAVN_KEY = '38346591';

interface ApiTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number;
  artwork: string;
  audioUrl: string;
  source: 'jiosaavn';
  qualityBadge: string;
  previewOnly: boolean;
  explicit?: boolean;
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

function sendJson(res: any, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/')) return next();

    const parsed = new URL(rawUrl, 'http://127.0.0.1');
    const path = parsed.pathname;

    try {
      // Health check
      if (path === '/api/health') {
        return sendJson(res, 200, { ok: true, engines: ['jiosaavn'] });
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
        const source = parsed.searchParams.get('source') || '';
        const enc = parsed.searchParams.get('enc') || '';

        let target: { url: string; contentType: string } | null = null;

        if (source === 'jiosaavn' && enc) {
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

        // Forward bounded ranges for seeking and playback.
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
        res.on('close', () => {
          nodeStream.destroy();
        });
        nodeStream.pipe(res);
        return;
      }

      return sendJson(res, 404, { error: 'Unknown API route' });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
    }
}

export function mochyApiPlugin(): Plugin {
  return {
    name: 'stellar-music-api',
    configureServer(server) {
      server.middlewares.use(handleApiRequest);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleApiRequest);
    },
  };
}
