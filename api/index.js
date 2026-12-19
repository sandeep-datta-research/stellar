// server/mochyApiPlugin.ts
import forge from "node-forge";
import { Readable } from "node:stream";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";
var JIOSAAVN_API = "https://www.jiosaavn.com/api.php";
var JIOSAAVN_KEY = "38346591";
var streamCache = /* @__PURE__ */ new Map();
function cacheStream(key, url, contentType = "audio/mp4") {
  streamCache.set(key, { url, contentType, expiresAt: Date.now() + 40 * 60 * 1e3 });
}
function getCachedStream(key) {
  const entry = streamCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    streamCache.delete(key);
    return null;
  }
  return entry;
}
function upgradeThumb(url) {
  if (!url) return "";
  if (url.includes("googleusercontent.com")) {
    return url.replace(/=w\d+-h\d+[^&]*/, "=w600-h600-l90-rj");
  }
  if (url.includes("saavncdn.com")) {
    return url.replace(/_(50x50|150x150)\./, "_500x500.");
  }
  return url;
}
function unescapeHtml(text) {
  return text.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
}
function decryptJioSaavnUrl(encrypted) {
  try {
    const decipher = forge.cipher.createDecipher("DES-ECB", forge.util.createBuffer(JIOSAAVN_KEY, "raw"));
    decipher.start();
    decipher.update(forge.util.createBuffer(forge.util.decode64(encrypted.trim())));
    decipher.finish();
    const out = decipher.output.toString().trim();
    return out.startsWith("http") ? out : null;
  } catch {
    return null;
  }
}
async function resolveBestJioSaavnUrl(encrypted) {
  const orig = decryptJioSaavnUrl(encrypted);
  if (!orig) return null;
  const match = orig.match(/_(12|48|96|160|320)\.(mp4|m4a|aac|mp3)/i);
  if (!match) return { url: orig, kbps: "AAC" };
  for (const kbps of ["320", "160"]) {
    const candidate = orig.replace(/_(12|48|96|160|320)\.(mp4|m4a|aac|mp3)/i, `_${kbps}.$2`);
    if (candidate === orig) return { url: orig, kbps };
    try {
      const probe = await fetch(candidate, {
        headers: { "User-Agent": UA, Range: "bytes=0-1" },
        signal: AbortSignal.timeout(2200)
      });
      if (probe.ok || probe.status === 206) {
        return { url: candidate, kbps };
      }
    } catch {
    }
  }
  return { url: orig, kbps: match[1] };
}
async function searchJioSaavn(query, limit = 12) {
  try {
    const url = `${JIOSAAVN_API}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=android&p=1&n=${limit}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA, Cookie: "explicit_content=1" },
      signal: AbortSignal.timeout(5500)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const out = [];
    for (const s of json.results || []) {
      const enc = s.more_info?.encrypted_media_url;
      if (!s.id || !s.title || !enc) continue;
      const artists = (s.more_info?.artistMap?.primary_artists || []).map((a) => unescapeHtml(a.name || "")).filter(Boolean);
      const is320 = String(s.more_info?.["320kbps"] || "").toLowerCase() === "true";
      out.push({
        id: `saavn-${s.id}`,
        title: unescapeHtml(s.title),
        artist: artists.join(", ") || "JioSaavn",
        album: unescapeHtml(s.more_info?.album || "Single"),
        genre: s.language ? s.language.charAt(0).toUpperCase() + s.language.slice(1) : "Pop",
        duration: parseInt(s.more_info?.duration || "0", 10) || 0,
        artwork: upgradeThumb(s.image),
        audioUrl: `/api/stream?source=jiosaavn&enc=${encodeURIComponent(enc)}`,
        source: "jiosaavn",
        qualityBadge: is320 ? "320K" : "AAC",
        previewOnly: false,
        explicit: s.explicit_content === "1"
      });
    }
    return out;
  } catch {
    return [];
  }
}
function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}
async function handleApiRequest(req, res, next) {
  const rawUrl = req.url || "";
  if (!rawUrl.startsWith("/api/")) return next();
  const parsed = new URL(rawUrl, "http://127.0.0.1");
  const path = parsed.pathname;
  try {
    if (path === "/api/health") {
      return sendJson(res, 200, { ok: true, engines: ["jiosaavn"] });
    }
    if (path === "/api/jiosaavn/search") {
      const q = parsed.searchParams.get("q")?.trim() || "";
      if (!q) return sendJson(res, 200, { tracks: [] });
      const tracks = await searchJioSaavn(q, 16);
      return sendJson(res, 200, { tracks });
    }
    if (path === "/api/stream") {
      const source = parsed.searchParams.get("source") || "";
      const enc = parsed.searchParams.get("enc") || "";
      let target = null;
      if (source === "jiosaavn" && enc) {
        const cached = getCachedStream(`saavn:${enc.slice(0, 48)}`);
        if (cached) {
          target = cached;
        } else {
          const resolved = await resolveBestJioSaavnUrl(enc);
          if (resolved) {
            target = { url: resolved.url, contentType: "audio/mp4" };
            cacheStream(`saavn:${enc.slice(0, 48)}`, resolved.url, "audio/mp4");
          }
        }
      }
      if (!target) {
        return sendJson(res, 404, { error: "Could not resolve playable audio stream" });
      }
      const CHUNK_SIZE = 512 * 1024;
      const rangeHeader = req.headers.range ? String(req.headers.range) : "";
      let reqStart = 0;
      let reqEnd = null;
      const m = rangeHeader.match(/bytes=(\d*)-(\d*)/i);
      if (m) {
        reqStart = m[1] ? parseInt(m[1], 10) : 0;
        reqEnd = m[2] ? parseInt(m[2], 10) : null;
      }
      const boundedEnd = reqEnd !== null ? Math.min(reqEnd, reqStart + CHUNK_SIZE - 1) : reqStart + CHUNK_SIZE - 1;
      const upstreamHeaders = {
        "User-Agent": UA,
        Range: `bytes=${reqStart}-${boundedEnd}`
      };
      let upstream = await fetch(target.url, { headers: upstreamHeaders });
      if (!upstream.ok && upstream.status !== 206) {
        return sendJson(res, upstream.status, { error: "Upstream stream rejected request" });
      }
      res.statusCode = 206;
      res.setHeader("Content-Type", upstream.headers.get("content-type") || target.contentType);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "no-store");
      const contentLen = upstream.headers.get("content-length");
      if (contentLen) res.setHeader("Content-Length", contentLen);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) res.setHeader("Content-Range", contentRange);
      if (!upstream.body) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(upstream.body);
      res.on("close", () => {
        nodeStream.destroy();
      });
      nodeStream.pipe(res);
      return;
    }
    return sendJson(res, 404, { error: "Unknown API route" });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : "Server error" });
  }
}

// server/vercel.ts
async function handler(req, res) {
  const url = new URL(req.url || "/", "https://localhost");
  const route = url.searchParams.get("__route") || "";
  url.searchParams.delete("__route");
  req.url = `/api/${route}${url.search}`;
  await handleApiRequest(req, res, () => {
    res.statusCode = 404;
    res.end();
  });
}
export {
  handler as default
};
