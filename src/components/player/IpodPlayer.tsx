import React, { useState } from 'react';
import { useMochy } from '../../store/MochyContext';
import { formatTimePadded } from '../../utils';

type IpodScreen = 'nowplaying' | 'menu' | 'queue' | 'library';

export const IpodPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    nextTrack,
    prevTrack,
    currentTime,
    duration,
    seek,
    queue,
    playTrack,
    localTracks,
    trending,
    setPlayerOpen,
    setRoute,
  } = useMochy();

  const [screen, setScreen] = useState<IpodScreen>('nowplaying');
  const [cursor, setCursor] = useState(0);

  if (!currentTrack) return null;
  const safeDur = duration || currentTrack.duration || 1;
  const progress = Math.min(100, (currentTime / safeDur) * 100);
  const remaining = Math.max(0, safeDur - currentTime);

  const menuItems = [
    { label: 'Now Playing', action: () => setScreen('nowplaying') },
    { label: 'Queue', action: () => { setCursor(0); setScreen('queue'); } },
    { label: 'Local Music', action: () => { setCursor(0); setScreen('library'); } },
    { label: 'Audio Lab', action: () => { setPlayerOpen(false); setRoute('audiolab'); } },
    { label: 'Exit iPod', action: () => setPlayerOpen(false) },
  ];

  const listTracks = screen === 'queue' ? queue : localTracks.length ? localTracks : trending;

  const handleWheelStep = (dir: 1 | -1) => {
    if (screen === 'menu') {
      setCursor((c) => (c + dir + menuItems.length) % menuItems.length);
    } else if (screen === 'queue' || screen === 'library') {
      if (!listTracks.length) return;
      setCursor((c) => (c + dir + listTracks.length) % listTracks.length);
    } else {
      seek(Math.max(0, Math.min(safeDur, currentTime + dir * 5)));
    }
  };

  const handleSelect = () => {
    if (screen === 'menu') {
      menuItems[cursor]?.action();
    } else if (screen === 'queue' || screen === 'library') {
      const target = listTracks[cursor];
      if (target) {
        playTrack(target, listTracks);
        setScreen('nowplaying');
      }
    } else {
      togglePlay();
    }
  };

  const handleMenu = () => {
    if (screen === 'nowplaying') {
      setCursor(0);
      setScreen('menu');
    } else if (screen === 'menu') {
      setScreen('nowplaying');
    } else {
      setCursor(0);
      setScreen('menu');
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        flex: 1,
        display: 'grid',
        placeItems: 'center',
        padding: '48px 16px 24px',
        overflow: 'auto',
      }}
    >
      {/* Brushed Aluminum iPod Classic Chassis (matches app-ipod.webp) */}
      <div
        className="ipod-chassis"
        style={{
          width: 'min(368px, 94vw)',
          padding: '20px 18px 24px',
          borderRadius: 34,
          background: 'linear-gradient(145deg, #f3f4f6 0%, #d4d4d8 48%, #a1a1aa 100%)',
          boxShadow: '0 36px 90px rgba(0,0,0,0.75), inset 0 2px 3px rgba(255,255,255,0.85), inset 0 -4px 12px rgba(0,0,0,0.2)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          userSelect: 'none',
        }}
      >
        {/* LCD Screen */}
        <div
          style={{
            width: '100%',
            height: 278,
            borderRadius: 10,
            background: '#ffffff',
            border: '4px solid #6b7280',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.22)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            color: '#111827',
          }}
        >
          {/* Classic Chrome Header */}
          <div
            style={{
              height: 26,
              padding: '0 10px',
              background: 'linear-gradient(180deg, #f3f4f6 0%, #d1d5db 100%)',
              borderBottom: '1px solid #9ca3af',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12.5,
              fontWeight: 700,
              color: '#111',
            }}
          >
            <span>
              {screen === 'nowplaying'
                ? 'Now Playing'
                : screen === 'menu'
                ? 'Stellar iPod'
                : screen === 'queue'
                ? 'Queue'
                : 'Library'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 10, color: '#2563eb' }}>{isPlaying ? '▶' : '❚❚'}</span>
              <div
                style={{
                  width: 22,
                  height: 11,
                  border: '1px solid #6b7280',
                  borderRadius: 2,
                  padding: 1,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div style={{ width: '80%', height: '100%', background: 'linear-gradient(180deg,#86efac,#22c55e)' }} />
              </div>
            </div>
          </div>

          {/* LCD Body */}
          {screen === 'nowplaying' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '18px 16px 12px', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1 }}>
                {/* 3D tilted album art with mirror reflection */}
                <div style={{ perspective: 480, flexShrink: 0 }}>
                  <div style={{ transform: 'rotateY(18deg)', transformStyle: 'preserve-3d' }}>
                    <img
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      style={{
                        width: 116,
                        height: 116,
                        objectFit: 'cover',
                        boxShadow: '6px 10px 18px rgba(0,0,0,0.28)',
                        display: 'block',
                      }}
                    />
                    <img
                      src={currentTrack.artwork}
                      alt=""
                      style={{
                        width: 116,
                        height: 44,
                        objectFit: 'cover',
                        transform: 'scaleY(-1)',
                        opacity: 0.25,
                        maskImage: 'linear-gradient(180deg, transparent 10%, black 100%)',
                        WebkitMaskImage: 'linear-gradient(180deg, transparent 10%, black 100%)',
                        display: 'block',
                      }}
                    />
                  </div>
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#000', lineHeight: 1.2, wordBreak: 'break-word' }}>
                    {currentTrack.title}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: '#4b5563', marginTop: 4 }}>
                    {currentTrack.artist}
                  </div>
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 3 }}>
                    {currentTrack.album}
                  </div>
                </div>
              </div>

              {/* Aqua Blue Progress Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {formatTimePadded(currentTime)}
                </span>
                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    seek(pct * safeDur);
                  }}
                  style={{
                    flex: 1,
                    height: 14,
                    borderRadius: 3,
                    background: 'linear-gradient(180deg, #d1d5db 0%, #f3f4f6 60%, #e5e7eb 100%)',
                    border: '1px solid #9ca3af',
                    overflow: 'hidden',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      width: `${progress}%`,
                      height: '100%',
                      background: 'linear-gradient(180deg, #93c5fd 0%, #3b82f6 50%, #2563eb 100%)',
                    }}
                  />
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  -{formatTimePadded(remaining)}
                </span>
              </div>
            </div>
          )}

          {screen === 'menu' && (
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {menuItems.map((item, idx) => (
                <div
                  key={item.label}
                  onClick={() => {
                    setCursor(idx);
                    item.action();
                  }}
                  style={{
                    padding: '9px 14px',
                    fontSize: 14,
                    fontWeight: 700,
                    display: 'flex',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    background: idx === cursor ? 'linear-gradient(180deg, #60a5fa, #2563eb)' : 'transparent',
                    color: idx === cursor ? '#fff' : '#111',
                  }}
                >
                  <span>{item.label}</span>
                  <span>›</span>
                </div>
              ))}
            </div>
          )}

          {(screen === 'queue' || screen === 'library') && (
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {listTracks.length === 0 ? (
                <div style={{ padding: 20, fontSize: 13, color: '#6b7280' }}>No tracks yet.</div>
              ) : (
                listTracks.slice(0, 20).map((t, idx) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      setCursor(idx);
                      playTrack(t, listTracks);
                      setScreen('nowplaying');
                    }}
                    style={{
                      padding: '8px 12px',
                      fontSize: 13,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      cursor: 'pointer',
                      background: idx === cursor ? 'linear-gradient(180deg, #60a5fa, #2563eb)' : 'transparent',
                      color: idx === cursor ? '#fff' : '#111',
                    }}
                  >
                    {t.title} — {t.artist}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Classic White Interactive Click Wheel */}
        <div
          onWheel={(e) => {
            e.preventDefault();
            handleWheelStep(e.deltaY > 0 ? 1 : -1);
          }}
          style={{
            position: 'relative',
            width: 226,
            height: 226,
            borderRadius: '50%',
            background: '#fbfbfc',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.16)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <button
            type="button"
            onClick={handleMenu}
            style={{ position: 'absolute', top: 18, fontSize: 14, fontWeight: 800, color: '#8e8e93', letterSpacing: '0.06em' }}
          >
            MENU
          </button>
          <button
            type="button"
            onClick={() => (screen === 'nowplaying' ? prevTrack() : handleWheelStep(-1))}
            aria-label="Previous"
            style={{ position: 'absolute', left: 16, fontSize: 18, fontWeight: 800, color: '#8e8e93' }}
          >
            ⏮
          </button>
          <button
            type="button"
            onClick={() => (screen === 'nowplaying' ? nextTrack() : handleWheelStep(1))}
            aria-label="Next"
            style={{ position: 'absolute', right: 16, fontSize: 18, fontWeight: 800, color: '#8e8e93' }}
          >
            ⏭
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play or Pause"
            style={{ position: 'absolute', bottom: 18, fontSize: 15, fontWeight: 800, color: '#8e8e93' }}
          >
            ▶ ❚❚
          </button>

          {/* Center select button */}
          <button
            type="button"
            onClick={handleSelect}
            aria-label="Select"
            style={{
              width: 82,
              height: 82,
              borderRadius: '50%',
              background: 'linear-gradient(145deg, #d4d4d8, #e4e4e7)',
              border: '1px solid #a1a1aa',
              boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.65)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
