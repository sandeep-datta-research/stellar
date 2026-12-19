export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTimePadded(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function formatDurationHM(totalSeconds: number): { h: number; m: number } {
  const mins = Math.floor(Math.max(0, totalSeconds) / 60);
  return { h: Math.floor(mins / 60), m: mins % 60 };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Deterministic tasteful gradient cover SVG as data URI fallback. */
export function makeFallbackCover(title: string, seed = 0): string {
  const palettes = [
    ['#4f46e5', '#0f172a', '#a855f7'],
    ['#0ea5e9', '#09090b', '#14b8a6'],
    ['#f43f5e', '#18181b', '#fb923c'],
    ['#10b981', '#052e16', '#38bdf8'],
    ['#eab308', '#1c1917', '#ef4444'],
    ['#8b5cf6', '#0c0a09', '#ec4899'],
  ];
  let hash = seed;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const [c1, c2, c3] = palettes[Math.abs(hash) % palettes.length];
  const letter = (title.trim()[0] || 'M').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <radialGradient id="g1" cx="25%" cy="20%" r="85%">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="55%" stop-color="${c2}" />
        <stop offset="100%" stop-color="#050506" />
      </radialGradient>
      <radialGradient id="g2" cx="85%" cy="80%" r="60%">
        <stop offset="0%" stop-color="${c3}" stop-opacity="0.7" />
        <stop offset="100%" stop-color="transparent" />
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#g1)"/>
    <rect width="512" height="512" fill="url(#g2)"/>
    <text x="50%" y="56%" text-anchor="middle" fill="rgba(255,255,255,0.22)" font-family="Inter,sans-serif" font-weight="900" font-size="220">${letter}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const colorCache = new Map<string, string>();

/** Extract a vibrant dominant accent color from cover art safely (handles CORS fallback). */
export function extractDominantColor(src: string): Promise<string> {
  if (!src) return Promise.resolve('#6366f1');
  const cached = colorCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const done = (hex: string) => {
      colorCache.set(src, hex);
      resolve(hex);
    };
    const timer = setTimeout(() => done('#3b3b4a'), 2200);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) return done('#3b3b4a');
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let bestR = 80;
        let bestG = 80;
        let bestB = 110;
        let bestScore = -1;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (r + g + b) / 3;
          const score = sat * 2 + (lum > 45 && lum < 210 ? 0.6 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestR = r;
            bestG = g;
            bestB = b;
          }
        }
        const hex = `#${[bestR, bestG, bestB]
          .map((n) => clamp(Math.round(n), 28, 220).toString(16).padStart(2, '0'))
          .join('')}`;
        done(hex);
      } catch {
        done('#3b3b4a');
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      done('#3b3b4a');
    };
    img.src = src;
  });
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99,102,241,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
