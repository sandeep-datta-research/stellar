import React, { useState } from 'react';
import { ChevronLeft, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { EQ_LABELS, EQ_PRESETS } from '../audio/eqPresets';
import { ReverbPreset } from '../types';
import { Visualizer } from '../components/Visualizer';

const REVERB_PRESETS: { id: ReverbPreset; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'studio', label: 'Studio' },
  { id: 'room', label: 'Room' },
  { id: 'plate', label: 'Plate' },
  { id: 'hall', label: 'Hall' },
  { id: 'cathedral', label: 'Cathedral' },
];

export const AudioLabScreen: React.FC = () => {
  const { setRoute, eq, updateEq, fx, updateFx, isPlaying, showToast } = useMochy();
  const [panel, setPanel] = useState<'overview' | 'eq' | 'fx'>('overview');

  const activeFxCount = [
    fx.eightDEnabled,
    fx.spatialEnabled,
    fx.reverbPreset !== 'off',
    fx.bassBoost > 0,
    fx.clarity > 0,
    Math.abs(fx.playbackRate - 1) > 0.01,
    fx.normalize,
  ].filter(Boolean).length;

  return (
    <div className="mochy-dots" style={{ minHeight: '100%' }}>
      <header className="mochy-topbar" style={{ background: 'transparent' }}>
        <button
          type="button"
          className="icon-circle press"
          onClick={() => (panel === 'overview' ? setRoute('settings') : setPanel('overview'))}
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="btn-pill-soft press"
          style={{ padding: '8px 14px', fontSize: 12.5 }}
          onClick={() => {
            updateEq({ enabled: false, preset: 'Flat', bands: Array(10).fill(0), preamp: 0 });
            updateFx({
              eightDEnabled: false,
              spatialEnabled: false,
              reverbPreset: 'off',
              bassBoost: 0,
              clarity: 0,
              playbackRate: 1,
              crossfadeSec: 0,
              normalize: false,
            });
            showToast('Audio Lab reset to flat');
          }}
        >
          <RotateCcw size={13} /> Reset
        </button>
      </header>

      <div className="page-wrap">
        <h1 className="page-title" style={{ fontSize: 'clamp(36px, 5vw, 52px)' }}>
          Audio<br />Lab
        </h1>

        {/* Live Spectrum */}
        <div className="mochy-card" style={{ marginBottom: 16, padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 12, fontWeight: 700, color: 'var(--soft)' }}>
            <span>REAL-TIME WEB AUDIO DSP</span>
            <span>{isPlaying ? 'ACTIVE' : 'STANDBY'}</span>
          </div>
          <Visualizer isPlaying={isPlaying} height={58} barCount={44} color={eq.enabled || activeFxCount ? '#f5e27a' : '#ffffff'} />
        </div>

        {/* OVERVIEW matching app-audiolab.webp */}
        {panel === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <button
              type="button"
              className="mochy-card press"
              onClick={() => setPanel('eq')}
              style={{
                position: 'relative',
                overflow: 'hidden',
                textAlign: 'left',
                minHeight: 150,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 800, color: eq.enabled ? 'var(--green)' : 'var(--faint)' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: eq.enabled ? 'var(--green)' : 'var(--faint)' }} />
                {eq.enabled ? `ON · ${eq.preset.toUpperCase()}` : 'OFF'}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.035em' }}>Equalizer</div>
              <Sliders
                size={130}
                strokeWidth={1}
                style={{
                  position: 'absolute',
                  right: 14,
                  bottom: -18,
                  color: 'rgba(255,255,255,0.12)',
                  transform: 'rotate(-10deg)',
                  pointerEvents: 'none',
                }}
              />
            </button>

            <button
              type="button"
              className="mochy-card press"
              onClick={() => setPanel('fx')}
              style={{
                position: 'relative',
                overflow: 'hidden',
                textAlign: 'left',
                minHeight: 150,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 800, color: activeFxCount ? 'var(--green)' : 'var(--faint)' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: activeFxCount ? 'var(--green)' : 'var(--faint)' }} />
                {activeFxCount ? `${activeFxCount} ACTIVE` : 'ALL OFF'}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.035em' }}>Audio Effect</div>
              <span
                style={{
                  position: 'absolute',
                  right: 20,
                  bottom: -24,
                  fontSize: 146,
                  fontWeight: 900,
                  fontStyle: 'italic',
                  color: 'transparent',
                  WebkitTextStroke: '1.5px rgba(255,255,255,0.14)',
                  pointerEvents: 'none',
                }}
              >
                FX
              </span>
            </button>

            {/* Quick Vibe Modes */}
            <div className="mochy-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.025em' }}>Quick Modes</div>
                <div style={{ fontSize: 12.5, color: 'var(--soft)', marginTop: 2 }}>
                  Crossmix · {fx.crossfadeSec === 0 ? 'OFF' : `${fx.crossfadeSec}s`}
                </div>
              </div>
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip press ${fx.playbackRate < 0.9 ? 'active' : ''}`}
                  onClick={() =>
                    updateFx({
                      playbackRate: fx.playbackRate < 0.9 ? 1.0 : 0.84,
                      preservePitch: false,
                      reverbPreset: fx.playbackRate < 0.9 ? 'off' : 'hall',
                      reverbMix: 0.34,
                    })
                  }
                >
                  <Sparkles size={13} style={{ display: 'inline', marginRight: 5 }} /> Slowed + Reverb
                </button>
                <button
                  type="button"
                  className={`chip press ${fx.playbackRate > 1.1 ? 'active' : ''}`}
                  onClick={() =>
                    updateFx({
                      playbackRate: fx.playbackRate > 1.1 ? 1.0 : 1.22,
                      preservePitch: false,
                      reverbPreset: 'off',
                    })
                  }
                >
                  Nightcore
                </button>
                <button
                  type="button"
                  className={`chip press ${fx.eightDEnabled ? 'active' : ''}`}
                  onClick={() => updateFx({ eightDEnabled: !fx.eightDEnabled })}
                >
                  8D Orbit
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 10-BAND EQUALIZER + AUTOEQ */}
        {panel === 'eq' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="mochy-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>10-Band Equalizer</div>
                <div style={{ fontSize: 13, color: 'var(--soft)' }}>
                  Preset: <b>{eq.preset}</b> · Preamp {eq.preamp.toFixed(1)} dB
                </div>
              </div>
              <button
                type="button"
                className={`mochy-toggle ${eq.enabled ? 'on' : ''}`}
                onClick={() => updateEq({ enabled: !eq.enabled })}
                aria-label="Toggle Equalizer"
              >
                <div className="mochy-toggle-knob" />
              </button>
            </div>

            {/* Presets */}
            <div className="mochy-card">
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--faint)', marginBottom: 10, letterSpacing: '0.06em' }}>
                STANDARD & AUTOEQ PRESETS
              </div>
              <div className="chip-row">
                {EQ_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    className={`chip press ${eq.preset === p.name ? 'active' : ''}`}
                    onClick={() => updateEq({ enabled: true, preset: p.name, bands: [...p.bands], preamp: p.preamp })}
                  >
                    {p.category === 'AutoEq' ? '🎧 ' : ''}
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Vertical sliders */}
            <div className="mochy-card" style={{ overflowX: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(36px, 1fr))', gap: 6, alignItems: 'center', minWidth: 380 }}>
                {eq.bands.map((db, idx) => (
                  <div key={EQ_LABELS[idx]} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: eq.enabled ? '#fff' : 'var(--faint)', fontVariantNumeric: 'tabular-nums' }}>
                      {db > 0 ? `+${db.toFixed(0)}` : db.toFixed(0)}
                    </span>
                    <div style={{ position: 'relative', width: 28, height: 146, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <input
                        type="range"
                        className="mochy-slider"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={db}
                        onChange={(e) => {
                          const next = [...eq.bands];
                          next[idx] = Number(e.target.value);
                          updateEq({ enabled: true, preset: 'Custom', bands: next });
                        }}
                        style={{
                          position: 'absolute',
                          width: 132,
                          transform: 'rotate(-90deg)',
                        }}
                      />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--soft)' }}>{EQ_LABELS[idx]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* AUDIO EFFECTS (FX) */}
        {panel === 'fx' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* 8D Audio */}
            <div className="mochy-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>8D Orbital Audio</div>
                  <div style={{ fontSize: 13, color: 'var(--soft)' }}>Rotates stereo stage smoothly around your head (best with headphones).</div>
                </div>
                <button
                  type="button"
                  className={`mochy-toggle ${fx.eightDEnabled ? 'on' : ''}`}
                  onClick={() => updateFx({ eightDEnabled: !fx.eightDEnabled })}
                >
                  <div className="mochy-toggle-knob" />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <label style={{ fontSize: 12.5, color: 'var(--soft)' }}>
                  Orbit Speed ({fx.eightDSpeed.toFixed(2)} Hz)
                  <input
                    type="range"
                    className="mochy-slider"
                    min={0.05}
                    max={0.6}
                    step={0.01}
                    value={fx.eightDSpeed}
                    onChange={(e) => updateFx({ eightDSpeed: Number(e.target.value) })}
                    style={{ marginTop: 8 }}
                  />
                </label>
                <label style={{ fontSize: 12.5, color: 'var(--soft)' }}>
                  Width Depth ({Math.round(fx.eightDDepth * 100)}%)
                  <input
                    type="range"
                    className="mochy-slider"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={fx.eightDDepth}
                    onChange={(e) => updateFx({ eightDDepth: Number(e.target.value) })}
                    style={{ marginTop: 8 }}
                  />
                </label>
              </div>
            </div>

            {/* Spatial Stage */}
            <div className="mochy-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>3D Spatial Stereo</div>
                  <div style={{ fontSize: 13, color: 'var(--soft)' }}>Haas micro-delay crossfeed room widening.</div>
                </div>
                <button
                  type="button"
                  className={`mochy-toggle ${fx.spatialEnabled ? 'on' : ''}`}
                  onClick={() => updateFx({ spatialEnabled: !fx.spatialEnabled })}
                >
                  <div className="mochy-toggle-knob" />
                </button>
              </div>
              <label style={{ fontSize: 12.5, color: 'var(--soft)' }}>
                Room Width ({Math.round(fx.spatialWidth * 100)}%)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={fx.spatialWidth}
                  onChange={(e) => updateFx({ spatialWidth: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
            </div>

            {/* Reverb */}
            <div className="mochy-card">
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>Convolver Reverb</div>
              <div className="chip-row" style={{ marginBottom: 12 }}>
                {REVERB_PRESETS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`chip press ${fx.reverbPreset === r.id ? 'active' : ''}`}
                    onClick={() => updateFx({ reverbPreset: r.id })}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <label style={{ fontSize: 12.5, color: 'var(--soft)' }}>
                Dry / Wet Mix ({Math.round(fx.reverbMix * 100)}%)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0.05}
                  max={0.85}
                  step={0.02}
                  value={fx.reverbMix}
                  onChange={(e) => updateFx({ reverbMix: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
            </div>

            {/* Tone, Speed, Crossfade */}
            <div className="mochy-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <label style={{ fontSize: 13.5, fontWeight: 700 }}>
                Bass Boost (+{fx.bassBoost.toFixed(1)} dB)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0}
                  max={12}
                  step={0.5}
                  value={fx.bassBoost}
                  onChange={(e) => updateFx({ bassBoost: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
              <label style={{ fontSize: 13.5, fontWeight: 700 }}>
                Air / Clarity (+{fx.clarity.toFixed(1)} dB)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0}
                  max={12}
                  step={0.5}
                  value={fx.clarity}
                  onChange={(e) => updateFx({ clarity: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
              <label style={{ fontSize: 13.5, fontWeight: 700 }}>
                Playback Speed ({fx.playbackRate.toFixed(2)}x)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0.5}
                  max={1.75}
                  step={0.02}
                  value={fx.playbackRate}
                  onChange={(e) => updateFx({ playbackRate: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
              <label style={{ fontSize: 13.5, fontWeight: 700 }}>
                Crossmix Crossfade ({fx.crossfadeSec}s)
                <input
                  type="range"
                  className="mochy-slider"
                  min={0}
                  max={10}
                  step={1}
                  value={fx.crossfadeSec}
                  onChange={(e) => updateFx({ crossfadeSec: Number(e.target.value) })}
                  style={{ marginTop: 8 }}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>Normalize / Soft Limiter</div>
                  <div style={{ fontSize: 12.5, color: 'var(--soft)' }}>Evens out loud and quiet tracks.</div>
                </div>
                <button
                  type="button"
                  className={`mochy-toggle ${fx.normalize ? 'on' : ''}`}
                  onClick={() => updateFx({ normalize: !fx.normalize })}
                >
                  <div className="mochy-toggle-knob" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
