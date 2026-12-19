import React, { useMemo, useState } from 'react';
import { ChevronUp, Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useMochy } from '../../store/MochyContext';
import { formatTime } from '../../utils';
import { LyricsView } from '../LyricsView';

export const FlagshipPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    nextTrack,
    prevTrack,
    currentTime,
    duration,
    seek,
    toggleLike,
    isLiked,
    lyrics,
    dominantColor,
  } = useMochy();

  const [showFullLyrics, setShowFullLyrics] = useState(false);

  const activeLine = useMemo(() => {
    const synced = lyrics?.synced || [];
    if (!synced.length) return null;
    let cur = synced[0];
    for (const l of synced) {
      if (currentTime >= l.time - 0.15) cur = l;
      else break;
    }
    return cur;
  }, [lyrics, currentTime]);

  if (!currentTrack) return null;
  const liked = isLiked(currentTrack.id);
  const safeDur = duration || currentTrack.duration || 1;

  return (
    <div style={{ position: 'relative', flex: 1, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
      <div
        style={{
          position: 'relative',
          width: 'min(480px, 100%)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          overflow: 'hidden',
          background: dominantColor,
          boxShadow: '0 0 80px rgba(0,0,0,0.65)',
        }}
      >
        {/* Edge-to-edge art melting into blurred bottom gradient (app-flagship.webp) */}
        <img
          src={currentTrack.artwork}
          alt={currentTrack.title}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '72%',
            objectFit: 'cover',
            maskImage: 'linear-gradient(180deg, black 52%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(180deg, black 52%, transparent 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.08) 40%, ${dominantColor}dd 64%, rgba(12,12,16,0.94) 100%)`,
            backdropFilter: showFullLyrics ? 'blur(38px)' : undefined,
            transition: 'backdrop-filter 0.35s ease',
          }}
        />

        {/* Drag indicator */}
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 84,
            height: 4,
            borderRadius: 999,
            background: 'rgba(255,255,255,0.45)',
            zIndex: 5,
          }}
        />

        {showFullLyrics ? (
          <div style={{ position: 'relative', zIndex: 4, flex: 1, padding: '68px 24px 16px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <img
                src={currentTrack.artwork}
                alt={currentTrack.title}
                style={{ width: 46, height: 46, borderRadius: 12, objectFit: 'cover' }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentTrack.title}
                </div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>{currentTrack.artist}</div>
              </div>
              <button type="button" className="icon-circle press" onClick={() => setShowFullLyrics(false)}>
                <ChevronUp size={20} style={{ transform: 'rotate(180deg)' }} />
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 0 }}>
              <LyricsView compact />
            </div>
          </div>
        ) : (
          <div style={{ position: 'relative', zIndex: 4, padding: '0 26px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Title + heart + expand */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
                <div style={{ fontSize: 16, color: 'rgba(255,255,255,0.82)', fontWeight: 600 }}>
                  {currentTrack.artist}
                </div>
              </div>
              <button
                type="button"
                className="icon-circle press"
                onClick={() => toggleLike(currentTrack)}
                style={{ color: liked ? '#ff5c77' : '#fff', background: 'rgba(255,255,255,0.18)' }}
                aria-label="Like"
              >
                <Heart size={20} fill={liked ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className="icon-circle press"
                onClick={() => setShowFullLyrics(true)}
                style={{ background: 'rgba(255,255,255,0.18)' }}
                aria-label="Open lyrics"
              >
                <ChevronUp size={20} />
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
                  background: `linear-gradient(90deg, #fff ${(currentTime / safeDur) * 100}%, rgba(255,255,255,0.32) 0%)`,
                }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.88)',
                  marginTop: 7,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration || currentTrack.duration)}</span>
              </div>
            </div>

            {/* Chunky white controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-evenly', padding: '12px 0 18px' }}>
              <button type="button" className="press" onClick={prevTrack} aria-label="Previous" style={{ color: '#fff', padding: 10 }}>
                <SkipBack size={42} fill="currentColor" strokeWidth={1.5} />
              </button>
              <button type="button" className="press" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} style={{ color: '#fff', padding: 10 }}>
                {isPlaying ? (
                  <Pause size={48} fill="currentColor" strokeWidth={1.5} />
                ) : (
                  <Play size={48} fill="currentColor" strokeWidth={1.5} />
                )}
              </button>
              <button type="button" className="press" onClick={nextTrack} aria-label="Next" style={{ color: '#fff', padding: 10 }}>
                <SkipForward size={42} fill="currentColor" strokeWidth={1.5} />
              </button>
            </div>

            {/* Bottom synced lyric preview pill */}
            <button
              type="button"
              className="press"
              onClick={() => setShowFullLyrics(true)}
              style={{
                width: '100%',
                padding: '14px 18px',
                borderRadius: 18,
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.12)',
                backdropFilter: 'blur(20px)',
                textAlign: 'left',
                fontSize: 16,
                fontWeight: 800,
                color: 'rgba(255,255,255,0.9)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeLine ? (
                <span>{activeLine.text}</span>
              ) : (
                <span style={{ color: 'rgba(255,255,255,0.6)' }}>Tap for synced lyrics...</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
