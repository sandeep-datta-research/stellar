import React from 'react';
import { ChevronLeft, RotateCcw } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { BlurLevel } from '../types';

const ACCENTS = ['#f5e27a', '#ffffff', '#60a5fa', '#c084fc', '#4ade80', '#fb7185', '#ffb340'];

export const CustomizeScreen: React.FC = () => {
  const { setRoute, appearance, updateAppearance } = useMochy();

  return (
    <div>
      <header className="mochy-topbar">
        <button type="button" className="icon-circle press" onClick={() => setRoute('settings')} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
      </header>

      <div className="page-wrap">
        <h1 className="page-title">Customize</h1>

        {/* Live Cover Rounding Visual Card (matches app-customisation.webp!) */}
        <div className="mochy-card" style={{ position: 'relative', overflow: 'hidden', minHeight: 204, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.15 }}>
                  Cover<br />rounding
                </span>
                <button
                  type="button"
                  onClick={() => updateAppearance({ coverRadius: 20 })}
                  style={{ color: 'var(--soft)' }}
                  title="Reset rounding"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
              <div style={{ fontSize: 42, fontWeight: 900, letterSpacing: '-0.04em', marginTop: 48 }}>
                {appearance.coverRadius}px
              </div>
            </div>

            {/* Live corner preview */}
            <div style={{ position: 'relative', width: 170, height: 155, marginRight: -20, marginTop: -20 }}>
              <div
                style={{
                  width: 170,
                  height: 155,
                  background: '#e5e5e8',
                  borderBottomLeftRadius: `${appearance.coverRadius * 2.1}px`,
                  transition: 'border-radius 0.12s ease',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: -14,
                  bottom: -14,
                  width: 80,
                  height: 80,
                  borderLeft: '4px solid #fff',
                  borderBottom: '4px solid #fff',
                  borderBottomLeftRadius: `${appearance.coverRadius * 2.1 + 10}px`,
                  transition: 'border-radius 0.12s ease',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>
        </div>

        <div className="mochy-card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>customize it</div>
          <input
            type="range"
            className="mochy-slider"
            min={0}
            max={36}
            step={1}
            value={appearance.coverRadius}
            onChange={(e) => updateAppearance({ coverRadius: Number(e.target.value) })}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--faint)', marginTop: 6 }}>
            <span>square</span>
            <span>more rounded</span>
          </div>
        </div>

        {/* Blur intensity */}
        <div className="mochy-card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>Blur Intensity</div>
          <div style={{ fontSize: 13, color: 'var(--soft)', marginBottom: 12 }}>
            Turn off or set low for extra-smooth performance on older hardware.
          </div>
          <div className="chip-row">
            {(['off', 'low', 'high'] as BlurLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`chip press ${appearance.blurLevel === lvl ? 'active' : ''}`}
                onClick={() => updateAppearance({ blurLevel: lvl })}
                style={{ textTransform: 'capitalize' }}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Accent Color */}
        <div className="mochy-card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 12 }}>Accent Highlight</div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {ACCENTS.map((hex) => (
              <button
                key={hex}
                type="button"
                className="press"
                onClick={() => updateAppearance({ accentColor: hex })}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: hex,
                  border:
                    appearance.accentColor === hex
                      ? '3px solid #fff'
                      : '2px solid rgba(255,255,255,0.16)',
                  boxShadow: appearance.accentColor === hex ? `0 0 0 3px ${hex}44` : undefined,
                }}
                aria-label={`Set accent ${hex}`}
              />
            ))}
          </div>
        </div>

        {/* Animation Speed & Lyrics Size */}
        <div className="mochy-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 10 }}>Animation Speed</div>
            <div className="chip-row">
              {[
                { id: 'normal', label: 'Smooth' },
                { id: 'snappy', label: 'Snappy' },
                { id: 'reduced', label: 'Reduced' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip press ${appearance.animationSpeed === m.id ? 'active' : ''}`}
                  onClick={() =>
                    updateAppearance({ animationSpeed: m.id as 'normal' | 'snappy' | 'reduced' })
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <label style={{ fontSize: 14, fontWeight: 700 }}>
            Lyrics Font Scale ({Math.round(appearance.lyricsSize * 100)}%)
            <input
              type="range"
              className="mochy-slider"
              min={0.8}
              max={1.35}
              step={0.05}
              value={appearance.lyricsSize}
              onChange={(e) => updateAppearance({ lyricsSize: Number(e.target.value) })}
              style={{ marginTop: 10 }}
            />
          </label>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Show Stream Quality Badges</div>
              <div style={{ fontSize: 12.5, color: 'var(--soft)' }}>Displays AAC / FULL / FLAC / WAV badges.</div>
            </div>
            <button
              type="button"
              className={`mochy-toggle ${appearance.showQualityBadge ? 'on' : ''}`}
              onClick={() => updateAppearance({ showQualityBadge: !appearance.showQualityBadge })}
            >
              <div className="mochy-toggle-knob" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
