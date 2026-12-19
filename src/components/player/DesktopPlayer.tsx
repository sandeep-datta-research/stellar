import React, { useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  MessageSquareText,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useMochy } from '../../store/MochyContext';
import { formatTime } from '../../utils';
import { LyricsView } from '../LyricsView';
import { Visualizer } from '../Visualizer';

export const DesktopPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    nextTrack,
    prevTrack,
    currentTime,
    duration,
    seek,
    volume,
    setVolume,
    muted,
    toggleMute,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    toggleLike,
    isLiked,
    setQueueOpen,
    setPlayerOpen,
    setRoute,
  } = useMochy();

  const [rightTab, setRightTab] = useState<'lyrics' | 'visualizer'>('lyrics');
  const [volOpen, setVolOpen] = useState(false);

  if (!currentTrack) return null;
  const liked = isLiked(currentTrack.id);
  const safeDur = duration || currentTrack.duration || 1;

  return (
    <div style={{ position: 'relative', flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
      <div className="desktop-player-grid">
        {/* Left: Cover art + metadata + seek bar + controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%', maxWidth: 460, margin: '0 auto' }}>
          <div
            style={{
              width: '100%',
              aspectRatio: '1',
              borderRadius: 'var(--cover-radius)',
              overflow: 'hidden',
              boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.12)',
              background: '#111',
            }}
          >
            <img
              src={currentTrack.artwork}
              alt={currentTrack.title}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: isPlaying ? 'scale(1.015)' : 'scale(0.98)',
                transition: 'transform 0.55s var(--smooth)',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 28,
                    fontWeight: 800,
                    letterSpacing: '-0.035em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {currentTrack.title}
                </h1>
              </div>
              <div
                style={{
                  fontSize: 15,
                  color: 'rgba(255,255,255,0.68)',
                  fontWeight: 600,
                  marginTop: 2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentTrack.artist}
                {currentTrack.album ? ` — ${currentTrack.album}` : ''}
              </div>
            </div>
            <button
              type="button"
              className="icon-circle press"
              onClick={() => toggleLike(currentTrack)}
              aria-label="Like track"
              style={{ color: liked ? '#ff5c77' : '#fff' }}
            >
              <Heart size={19} fill={liked ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Seek bar */}
          <div>
            <input
              type="range"
              className="mochy-slider"
              min={0}
              max={safeDur}
              step={0.1}
              value={Math.min(currentTime, safeDur)}
              onChange={(e) => seek(Number(e.target.value))}
              style={{
                background: `linear-gradient(90deg, #fff ${(currentTime / safeDur) * 100}%, rgba(255,255,255,0.22) 0%)`,
              }}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                fontWeight: 600,
                color: 'rgba(255,255,255,0.65)',
                marginTop: 6,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration || currentTrack.duration)}</span>
            </div>
          </div>

          {/* Transport controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
            <button
              type="button"
              className="mini-btn press"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              style={{ color: shuffle ? 'var(--accent)' : 'rgba(255,255,255,0.6)' }}
            >
              <Shuffle size={18} />
            </button>
            <button type="button" className="mini-btn press" onClick={prevTrack} aria-label="Previous">
              <SkipBack size={26} fill="currentColor" />
            </button>
            <button
              type="button"
              className="press"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              style={{
                width: 62,
                height: 62,
                borderRadius: '999px',
                background: '#ffffff',
                color: '#000000',
                display: 'grid',
                placeItems: 'center',
                boxShadow: '0 14px 34px rgba(0,0,0,0.45)',
              }}
            >
              {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" style={{ marginLeft: 3 }} />}
            </button>
            <button type="button" className="mini-btn press" onClick={nextTrack} aria-label="Next">
              <SkipForward size={26} fill="currentColor" />
            </button>
            <button
              type="button"
              className="mini-btn press"
              onClick={cycleRepeat}
              aria-label="Repeat"
              style={{ color: repeat !== 'off' ? 'var(--accent)' : 'rgba(255,255,255,0.6)' }}
            >
              {repeat === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
            </button>
          </div>
        </div>

        {/* Right: Synced Flow Lyrics OR Visualizer */}
        <div style={{ height: '100%', minHeight: 280, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {rightTab === 'lyrics' ? (
            <LyricsView />
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 24,
                padding: '0 16px',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.08em' }}>
                LIVE SPECTRUM ANALYZER
              </div>
              <Visualizer isPlaying={isPlaying} height={180} barCount={56} color="#ffffff" />
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)' }}>
                Adjust EQ, 8D Audio, Spatial Stage, and Reverb in Audio Lab.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-right floating action rail (matches app-desktop.webp) */}
      <div
        style={{
          position: 'fixed',
          right: 22,
          bottom: 24,
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {volOpen && (
          <div
            style={{
              padding: '14px 12px',
              borderRadius: 999,
              background: 'rgba(20,20,24,0.86)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(20px)',
              width: 150,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <input
              type="range"
              className="mochy-slider"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </div>
        )}
        <button
          type="button"
          className="icon-circle press"
          onClick={() => setVolOpen((v) => !v)}
          onDoubleClick={toggleMute}
          aria-label="Volume"
        >
          {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          type="button"
          className="icon-circle press"
          onClick={() => setRightTab((t) => (t === 'lyrics' ? 'visualizer' : 'lyrics'))}
          aria-label="Toggle lyrics / visualizer"
          style={{ background: rightTab === 'visualizer' ? 'rgba(255,255,255,0.28)' : undefined }}
        >
          {rightTab === 'lyrics' ? <MessageSquareText size={18} /> : <Disc3 size={18} />}
        </button>
        <button
          type="button"
          className="icon-circle press"
          onClick={() => {
            setPlayerOpen(false);
            setRoute('audiolab');
          }}
          aria-label="Audio Lab"
        >
          <SlidersHorizontal size={18} />
        </button>
        <button
          type="button"
          className="icon-circle press"
          onClick={() => setQueueOpen(true)}
          aria-label="Queue"
        >
          <ListMusic size={18} />
        </button>
      </div>
    </div>
  );
};
