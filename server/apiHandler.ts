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
  source: 'jiosaavn' | 'soundcloud' | 'archive';
  qualityBadge?: string;
  previewOnly: boolean;
  explicit?: boolean;
  hls?: boolean;
}

const streamCache = new Map<string, { url: string; contentType: string; expiresAt: number }>();

function cacheStream(key: string, url: string, contentType = 'audio/mp4') {
  streamCache.set(key, { url, contentType, expiresAt: Date.now() + 45 * 60 * 1000 });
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

function normalizeKey(title: string, artist: string): string {
  const cleanTitle = title.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|[^a-z0-9]/g, '');
  const cleanArtist = artist.split(',')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${cleanTitle}::${cleanArtist}`;
}

function scoreTrack(track: ApiTrack, query: string): number {
  const q = query.trim().toLowerCase();
  const title = track.title.toLowerCase();
  const artist = track.artist.toLowerCase();
  let score = 0;

  // Prefer JioSaavn (fast, high-bitrate 320K/160K AAC, zero DRM, reliable)
  if (track.source === 'jiosaavn') score += 50;
  else if (track.source === 'soundcloud') score += 20;
  else score += 5;

  if (title === q) score += 60;
  else if (title.startsWith(q)) score += 35;
  else if (title.includes(q)) score += 20;

  const words = q.split(/\s+/).filter(Boolean);
  for (const w of words) {
    if (title.includes(w)) score += 10;
    if (artist.includes(w)) score += 8;
  }

  // Slight bonus for proper song lengths (1m30s – 8m)
  if (track.duration >= 90 && track.duration <= 480) score += 8;
  return score;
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

async function searchJioSaavn(query: string, limit = 20): Promise<ApiTrack[]> {
  try {
    const url = `${JIOSAAVN_API}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=android&p=1&n=${limit}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': UA, Cookie: 'explicit_content=1' },
      signal: AbortSignal.timeout(6000),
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
      const artists = (s.more_info?.artistMap?.primary_artists || [])
        .map((a) => unescapeHtml(a.name || ''))
        .filter(Boolean);
      out.push({
        id: `saavn-${s.id}`,
        title: unescapeHtml(s.title),
        artist: artists.join(', ') || 'Unknown Artist',
        album: unescapeHtml(s.more_info?.album || 'Single'),
        genre: s.language ? s.language.charAt(0).toUpperCase() + s.language.slice(1) : 'Pop',
        duration: parseInt(s.more_info?.duration || '0', 10) || 0,
        artwork: upgradeThumb(s.image),
        audioUrl: `/api/stream?source=jiosaavn&enc=${encodeURIComponent(enc)}`,
        source: 'jiosaavn',
        qualityBadge: String(s.more_info?.['320kbps'] || '').toLowerCase() === 'true' ? 'HQ' : 'AAC',
        previewOnly: false,
        explicit: s.explicit_content === '1',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function getJioSaavnSuggestions(query: string): Promise<string[]> {
  try {
    const url = `${JIOSAAVN_API}?__call=autocomplete.get&_format=json&_marker=0&cc=in&includeMetaTags=1&query=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': UA },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      songs?: { data?: { title?: string }[] };
      artists?: { data?: { title?: string }[] };
    };
    const items = [
      ...(data.songs?.data || []).map((s) => unescapeHtml(s.title || '')),
      ...(data.artists?.data || []).map((a) => unescapeHtml(a.title || '')),
    ].filter(Boolean);
    return Array.from(new Set(items)).slice(0, 6);
  } catch {
    return [];
  }
}

let scClientId: { value: string; expiresAt: number } | null = null;
async function getSoundCloudClientId(force = false): Promise<string | null> {
  if (!force && scClientId && Date.now() < scClientId.expiresAt) return scClientId.value;
  try {
    const html = await fetch('https://soundcloud.com', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5000),
    }).then((r) => r.text());
    const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
    for (const url of scripts.slice(-6).reverse()) {
      const js = await fetch(url, { signal: AbortSignal.timeout(4500) }).then((r) => r.text());
      const m = js.match(/client_id:"([a-zA-Z0-9]{32})"/);
      if (m) {
        scClientId = { value: m[1], expiresAt: Date.now() + 6 * 60 * 60 * 1000 };
        return m[1];
      }
    }
  } catch {
    // unavailable
  }
  return null;
}

async function searchSoundCloud(query: string, limit = 10): Promise<ApiTrack[]> {
  try {
    let cid = await getSoundCloudClientId();
    if (!cid) return [];
    let res = await fetch(
      `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&limit=${limit}&client_id=${cid}`,
      { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(5500) }
    );
    if (res.status === 401 || res.status === 403) {
      cid = await getSoundCloudClientId(true);
      if (!cid) return [];
      res = await fetch(
        `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&limit=${limit}&client_id=${cid}`,
        { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(5500) }
      );
    }
    if (!res.ok) return [];
    const data = (await res.json()) as {
      collection?: {
        id: number;
        title?: string;
        genre?: string;
        duration?: number;
        artwork_url?: string | null;
        user?: { username?: string; avatar_url?: string | null };
        media?: { transcodings?: { url?: string; format?: { protocol?: string; mime_type?: string } }[] };
      }[];
    };
    const out: ApiTrack[] = [];
    for (const t of data.collection || []) {
      const trans = t.media?.transcodings || [];
      const hlsTrans =
        trans.find((x) => x.format?.protocol === 'hls' && x.format?.mime_type?.includes('mp4')) ||
        trans.find((x) => x.format?.protocol === 'hls');
      const progTrans = trans.find((x) => x.format?.protocol === 'progressive');
      const chosen = progTrans || hlsTrans;
      if (!chosen?.url || !t.title) continue;
      const artRaw = t.artwork_url || t.user?.avatar_url || '';
      const art = artRaw ? artRaw.replace('-large.', '-t500x500.') : '';
      const isHls = chosen.format?.protocol === 'hls';
      out.push({
        id: `sc-${t.id}`,
        title: t.title,
        artist: t.user?.username || 'Artist',
        album: 'Single',
        genre: t.genre || 'Electronic',
        duration: Math.round((t.duration || 0) / 1000),
        artwork: art,
        audioUrl: isHls
          ? `/api/sc/playlist?url=${encodeURIComponent(chosen.url)}`
          : `/api/stream?source=soundcloud&url=${encodeURIComponent(chosen.url)}`,
        source: 'soundcloud',
        qualityBadge: 'HQ',
        previewOnly: false,
        hls: isHls,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function resolveSoundCloudStream(transcodingUrl: string): Promise<string | null> {
  try {
    let cid = await getSoundCloudClientId();
    if (!cid) return null;
    let r = await fetch(`${transcodingUrl}?client_id=${cid}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5000),
    });
    if (r.status === 401 || r.status === 403) {
      cid = await getSoundCloudClientId(true);
      if (!cid) return null;
      r = await fetch(`${transcodingUrl}?client_id=${cid}`, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(5000),
      });
    }
    if (!r.ok) return null;
    const j = (await r.json()) as { url?: string };
    return j.url || null;
  } catch {
    return null;
  }
}

async function resolveArchiveStreamUrl(identifier: string): Promise<{ url: string; contentType: string } | null> {
  const cached = getCachedStream(`ia:${identifier}`);
  if (cached) return cached;
  try {
    const meta = (await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal: AbortSignal.timeout(6000),
    }).then((r) => r.json())) as { files?: { name?: string }[] };
    const files = meta.files || [];
    const picked =
      files.find((f) => /\.flac$/i.test(f.name || '')) ||
      files.find((f) => /\.mp3$/i.test(f.name || '')) ||
      files.find((f) => /\.(m4a|ogg|wav)$/i.test(f.name || ''));
    if (!picked?.name) return null;
    const url = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(picked.name)}`;
    const contentType = /\.flac$/i.test(picked.name)
      ? 'audio/flac'
      : /\.m4a$/i.test(picked.name)
      ? 'audio/mp4'
      : /\.ogg$/i.test(picked.name)
      ? 'audio/ogg'
      : 'audio/mpeg';
    cacheStream(`ia:${identifier}`, url, contentType);
    return { url, contentType };
  } catch {
    return null;
  }
}

/** Smart unified search: blends JioSaavn (primary 320K AAC) + SoundCloud fills, deduplicated & ranked. */
async function unifiedSearch(query: string): Promise<ApiTrack[]> {
  const [saavn, sc] = await Promise.all([searchJioSaavn(query, 24), searchSoundCloud(query, 8)]);
  const seen = new Set<string>();
  const combined: ApiTrack[] = [];

  for (const track of [...saavn, ...sc]) {
    const key = normalizeKey(track.title, track.artist);
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(track);
  }

  combined.sort((a, b) => scoreTrack(b, query) - scoreTrack(a, query));
  return combined.slice(0, 28);
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://127.0.0.1');
  const path = parsed.pathname;

  try {
    if (path === '/api/health') {
      return sendJson(res, 200, { ok: true, engines: ['jiosaavn', 'soundcloud', 'archive'] });
    }

    // Curated home feed driven primarily by JioSaavn (clean original hits)
    if (path === '/api/home') {
      const [globalHits, hindiHits, chillHits] = await Promise.all([
        searchJioSaavn('The Weeknd', 8),
        searchJioSaavn('Arijit Singh', 10),
        searchJioSaavn('Dua Lipa', 8),
      ]);
      const isCleanOriginal = (t: ApiTrack) =>
        !/trending version|viral version|study session|stress relief|lounge acoustic|cracks and pops/i.test(t.title);

      const seen = new Set<string>();
      const pickUnique = (arr: ApiTrack[]) =>
        arr.filter((t) => {
          if (!isCleanOriginal(t)) return false;
          const k = normalizeKey(t.title, t.artist);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });

      const trending = pickUnique([
        ...globalHits.slice(0, 4),
        ...hindiHits.slice(0, 4),
        ...chillHits.slice(0, 4),
      ]);
      const discover = pickUnique([...hindiHits.slice(4), ...globalHits.slice(4), ...chillHits.slice(4)]);
      return sendJson(res, 200, { trending, discover });
    }

    // JioSaavn built-in lyrics fallback
    if (path === '/api/lyrics') {
      const id = parsed.searchParams.get('id')?.trim() || '';
      if (!id) return sendJson(res, 200, { plain: null });
      try {
        const lRes = await fetch(
          `${JIOSAAVN_API}?__call=lyrics.getLyrics&_format=json&_marker=0&api_version=4&ctx=android&lyrics_id=${encodeURIComponent(id)}`,
          { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(4000) }
        );
        if (!lRes.ok) return sendJson(res, 200, { plain: null });
        const data = (await lRes.json()) as { lyrics?: string };
        const clean = data.lyrics
          ? unescapeHtml(data.lyrics.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
          : null;
        return sendJson(res, 200, { plain: clean || null });
      } catch {
        return sendJson(res, 200, { plain: null });
      }
    }

    // Unified smart search
    if (path === '/api/search') {
      const q = parsed.searchParams.get('q')?.trim() || '';
      if (!q) return sendJson(res, 200, { tracks: [] });
      return sendJson(res, 200, { tracks: await unifiedSearch(q) });
    }

    // Live search suggestions from JioSaavn
    if (path === '/api/suggestions') {
      const q = parsed.searchParams.get('q')?.trim() || '';
      if (!q) return sendJson(res, 200, { suggestions: [] });
      return sendJson(res, 200, { suggestions: await getJioSaavnSuggestions(q) });
    }

    // SoundCloud HLS playlist proxy — rewrites segment URLs same-origin to avoid SoundCloud CDN CORS blocks
    if (path === '/api/sc/playlist') {
      const transUrl = parsed.searchParams.get('url') || '';
      if (!transUrl) return sendJson(res, 400, { error: 'Missing url' });
      const resolved = await resolveSoundCloudStream(transUrl);
      if (!resolved) return sendJson(res, 404, { error: 'Stream unavailable' });

      const plRes = await fetch(resolved, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(7000),
      });
      if (!plRes.ok) return sendJson(res, plRes.status, { error: 'Playlist unavailable' });
      const playlistText = await plRes.text();
      const base = new URL(resolved);

      const toProxy = (rawRef: string) => {
        const abs = new URL(rawRef, base).toString();
        return `/api/sc/seg?u=${Buffer.from(abs, 'utf8').toString('base64url')}`;
      };

      const rewritten = playlistText
        .split('\n')
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return line;
          if (trimmed.startsWith('#')) {
            return line.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${toProxy(uri)}"`);
          }
          return toProxy(trimmed);
        })
        .join('\n');

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(rewritten);
      return;
    }

    // SoundCloud HLS segment proxy (locked strictly to SoundCloud CDN hosts)
    if (path === '/api/sc/seg') {
      const encUrl = parsed.searchParams.get('u') || '';
      if (!encUrl) return sendJson(res, 400, { error: 'Missing u' });
      let segUrl: URL;
      try {
        segUrl = new URL(Buffer.from(encUrl, 'base64url').toString('utf8'));
      } catch {
        return sendJson(res, 400, { error: 'Invalid segment URL' });
      }
      const allowedHost =
        segUrl.hostname.endsWith('.soundcloud.cloud') ||
        segUrl.hostname.endsWith('.sndcdn.com') ||
        segUrl.hostname.endsWith('.soundcloud.com');
      if (!allowedHost || segUrl.protocol !== 'https:') {
        return sendJson(res, 403, { error: 'Disallowed host' });
      }

      const headers: Record<string, string> = { 'User-Agent': UA };
      if (req.headers.range) headers.Range = String(req.headers.range);

      const segRes = await fetch(segUrl.toString(), { headers, signal: AbortSignal.timeout(10000) });
      if (!segRes.ok && segRes.status !== 206) {
        return sendJson(res, segRes.status, { error: 'Segment unavailable' });
      }
      res.statusCode = segRes.status;
      res.setHeader('Content-Type', segRes.headers.get('content-type') || 'audio/mp4');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      const len = segRes.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);
      const cr = segRes.headers.get('content-range');
      if (cr) res.setHeader('Content-Range', cr);
      if (!segRes.body) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(segRes.body as any);
      req.on('close', () => nodeStream.destroy());
      nodeStream.pipe(res);
      return;
    }

    // Legacy HLS resolver (kept for compatibility)
    if (path === '/api/sc/hls') {
      const transUrl = parsed.searchParams.get('url') || '';
      if (!transUrl) return sendJson(res, 400, { error: 'Missing url' });
      const resolved = await resolveSoundCloudStream(transUrl);
      if (!resolved) return sendJson(res, 404, { error: 'Stream unavailable' });
      return sendJson(res, 200, { url: resolved });
    }

    // Same-origin audio stream proxy with HTTP Range support (full Web Audio DSP + instant seeking)
    if (path === '/api/stream') {
      const source = parsed.searchParams.get('source') || 'jiosaavn';
      const id = parsed.searchParams.get('id') || '';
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
      } else if (source === 'soundcloud') {
        const transUrl = parsed.searchParams.get('url') || '';
        if (transUrl) {
          const scUrl = await resolveSoundCloudStream(transUrl);
          if (scUrl) target = { url: scUrl, contentType: 'audio/mpeg' };
        }
      } else if (source === 'archive' && id) {
        target = await resolveArchiveStreamUrl(id);
      }

      if (!target) {
        return sendJson(res, 404, { error: 'Could not resolve playable audio stream' });
      }

      // Bounded 1 MB chunked Range requests (instant seek + safe under Vercel's 4.5 MB body limit)
      const CHUNK_SIZE = 1024 * 1024;
      const rangeHeader = req.headers.range ? String(req.headers.range) : '';
      let reqStart = 0;
      let reqEnd: number | null = null;
      const m = rangeHeader.match(/bytes=(\d*)-(\d*)/i);
      if (m) {
        reqStart = m[1] ? parseInt(m[1], 10) : 0;
        reqEnd = m[2] ? parseInt(m[2], 10) : null;
      }
      const boundedEnd = reqEnd !== null ? Math.min(reqEnd, reqStart + CHUNK_SIZE - 1) : reqStart + CHUNK_SIZE - 1;

      const upstream = await fetch(target.url, {
        headers: {
          'User-Agent': UA,
          Range: `bytes=${reqStart}-${boundedEnd}`,
        },
      });

      if (!upstream.ok && upstream.status !== 206) {
        return sendJson(res, upstream.status, { error: 'Upstream stream rejected request' });
      }

      res.statusCode = upstream.status === 200 ? 200 : 206;
      let ct = upstream.headers.get('content-type') || target.contentType;
      // Some JioSaavn MP4 audio files report video/mp4; normalize to audio/mp4 for HTMLAudioElement
      if (source === 'jiosaavn' && ct.startsWith('video/')) {
        ct = 'audio/mp4';
      }
      res.setHeader('Content-Type', ct);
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
}
