import React, { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { formatDurationHM } from '../utils';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const GENRE_COLORS = ['#3b82f6', '#ea580c', '#10b981', '#a855f7', '#f5e27a', '#fb7185'];

export const StatsScreen: React.FC = () => {
  const { setRoute, listenHistory } = useMochy();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());

  const monthEvents = useMemo(
    () => listenHistory.filter((ev) => ev.month === selectedMonth),
    [listenHistory, selectedMonth]
  );

  const totalSec = useMemo(() => monthEvents.reduce((acc, ev) => acc + ev.seconds, 0), [monthEvents]);
  const { h, m } = formatDurationHM(totalSec);

  const uniqueSongs = useMemo(() => new Set(monthEvents.map((e) => e.trackId)).size, [monthEvents]);
  const uniqueArtists = useMemo(() => new Set(monthEvents.map((e) => e.artist)).size, [monthEvents]);

  const genreBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of monthEvents) {
      counts.set(ev.genre || 'Pop', (counts.get(ev.genre || 'Pop') || 0) + ev.seconds);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((acc, [, s]) => acc + s, 0) || 1;
    return sorted.slice(0, 5).map(([name, secs], idx) => ({
      name,
      pct: Math.round((secs / total) * 100),
      color: GENRE_COLORS[idx % GENRE_COLORS.length],
    }));
  }, [monthEvents]);

  const dominant = genreBreakdown[0];

  // SVG Donut calculation
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div>
      <header className="mochy-topbar">
        <button type="button" className="icon-circle press" onClick={() => setRoute('profile')} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
      </header>

      <div className="page-wrap">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
          <h1 className="page-title" style={{ marginBottom: 8 }}>Stats</h1>
          <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--faint)' }}>2026 Re'cap</span>
        </div>

        {/* Month Tick-Ruler Scrubber (matches app-stats.webp) */}
        <div style={{ margin: '10px 0 24px' }}>
          <div style={{ fontSize: 28, fontWeight: 800, marginBottom: 12 }}>{MONTH_FULL[selectedMonth]}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 4, alignItems: 'end', height: 42 }}>
            {MONTHS.map((label, idx) => {
              const active = idx === selectedMonth;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setSelectedMonth(idx)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
                >
                  <div
                    style={{
                      width: active ? 3 : 1.5,
                      height: active ? 30 : 16,
                      borderRadius: 99,
                      background: active ? '#fff' : 'rgba(255,255,255,0.28)',
                      transition: 'all 0.2s ease',
                    }}
                  />
                  <span style={{ fontSize: 10, fontWeight: 700, color: active ? '#fff' : 'var(--faint)' }}>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Listening Time Card */}
        <div className="mochy-card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>This month, you've been listening for</div>
          <div style={{ fontSize: 54, fontWeight: 900, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums' }}>
            {h}
            <span style={{ fontSize: 26, fontWeight: 700, color: 'var(--soft)' }}>h:</span>
            {m.toString().padStart(2, '0')}
            <span style={{ fontSize: 26, fontWeight: 700, color: 'var(--soft)' }}>m</span>
          </div>
          <div style={{ height: 1, background: 'var(--line)', margin: '18px 0 12px' }} />
          <div style={{ display: 'flex', gap: 18, fontSize: 13.5, color: 'var(--soft)', fontWeight: 600 }}>
            <span>■ {uniqueSongs} Songs</span>
            <span>■ {uniqueArtists} Artists</span>
            <span>■ {monthEvents.length} Sessions</span>
          </div>
        </div>

        {/* Dominant Genre Donut Card (matches app-stats.webp) */}
        <div className="mochy-card">
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--soft)' }}>Dominant Genre</div>
          <div style={{ fontSize: 32, fontWeight: 800, marginTop: 2, marginBottom: 18 }}>
            {dominant ? dominant.name : 'Play some music!'}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 36, flexWrap: 'wrap' }}>
            <svg width="144" height="144" viewBox="0 0 144 144">
              <circle cx="72" cy="72" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="18" />
              {genreBreakdown.map((g) => {
                const dash = (g.pct / 100) * circumference;
                const el = (
                  <circle
                    key={g.name}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={g.color}
                    strokeWidth="18"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offsetAcc}
                    transform="rotate(-90 72 72)"
                  />
                );
                offsetAcc += dash;
                return el;
              })}
            </svg>

            {dominant ? (
              <div>
                <div style={{ fontSize: 30, fontWeight: 900 }}>{dominant.pct}%</div>
                <div style={{ fontSize: 14, color: 'var(--soft)', marginBottom: 12 }}>{dominant.name}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {genreBreakdown.map((g) => (
                    <div key={g.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: g.color }} />
                      <span style={{ fontWeight: 600 }}>{g.name}</span>
                      <span style={{ color: 'var(--faint)' }}>{g.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--soft)', fontSize: 14 }}>
                Your genre donut chart builds automatically as you listen to tracks.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
