import React, { useMemo, useState } from 'react';
import { ChevronUp, Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useMochy } from '../../store/MochyContext';
import { LyricsView } from '../LyricsView';

export const TurntablePlayer: React.FC = () => {
  const { currentTrack, isPlaying, togglePlay, nextTrack, prevTrack, toggleLike, isLiked, lyrics, currentTime } = useMochy();
  const [lyricsOpen, setLyricsOpen] = useState(false);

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
  const ringText = `${currentTrack.title.toUpperCase()}  ·  ${currentTrack.artist.toUpperCase()}  ·  `.repeat(4);

  return (
    <div
      style={{
        position: 'relative',
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 'min(480px, 100%)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
          padding: '60px 24px 26px',
        }}
      >
        {/* Huge matte-black vinyl off the left edge (app-turntable.webp) */}
        <div
          style={{
            position: 'absolute',
            top: 40,
            left: -175,
            width: 520,
            height: 520,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <div
            className={`vinyl-spin ${isPlaying ? '' : 'paused'}`}
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background:
                'repeating-radial-gradient(circle at center, #0e0e10 0px, #0e0e10 2px, #16161a 3px, #09090b 4px)',
              boxShadow: '0 24px 80px rgba(0,0,0,0.85), inset 0 0 0 2px rgba(255,255,255,0.06)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {/* Etched curved track text */}
            <svg
              viewBox="0 0 500 500"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.45 }}
            >
              <defs>
                <path id="vinylTextPath" d="M250,250 m-196,0 a196,196 0 1,1 392,0 a196,196 0 1,1 -392,0" />
              </defs>
              <text
                fill="#ffffff"
                fontSize="16"
                fontWeight="700"
                letterSpacing="3"
                fontFamily="Inter, sans-serif"
              >
                <textPath href="#vinylTextPath">{ringText}</textPath>
              </text>
            </svg>

            {/* Center album art label */}
            <div
              style={{
                width: 248,
                height: 248,
                borderRadius: '50%',
                overflow: 'hidden',
                border: '6px solid #09090b',
                boxShadow: '0 0 0 1px rgba(255,255,255,0.1)',
                position: 'relative',
              }}
            >
              <img
                src={currentTrack.artwork}
                alt={currentTrack.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              {/* Spindle hole */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%,-50%)',
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: '#0d0d10',
                  border: '2px solid rgba(255,255,255,0.2)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Animated Metallic Tonearm */}
        <div
          style={{
            position: 'absolute',
            top: 22,
            right: 48,
            width: 34,
            height: 310,
            transformOrigin: '17px 26px',
            transform: isPlaying ? 'rotate(24deg)' : 'rotate(-6deg)',
            transition: 'transform 0.85s var(--smooth)',
            zIndex: 3,
            pointerEvents: 'none',
          }}
        >
          {/* Pivot mount */}
          <div
            style={{
              width: 34,
              height: 52,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #2d2d32, #0d0d0f)',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 10px 24px rgba(0,0,0,0.6)',
            }}
          />
          {/* Arm tube */}
          <div
            style={{
              width: 7,
              height: 212,
              margin: '-10px auto 0',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #6b6b73, #e4e4e7, #52525b)',
              boxShadow: '4px 10px 20px rgba(0,0,0,0.5)',
            }}
          />
          {/* Cartridge headshell */}
          <div
            style={{
              width: 24,
              height: 50,
              margin: '-6px auto 0',
              borderRadius: 6,
              background: 'linear-gradient(145deg, #232327, #0a0a0c)',
              border: '1px solid rgba(255,255,255,0.14)',
              transform: 'rotate(16deg)',
              boxShadow: '0 10px 20px rgba(0,0,0,0.7)',
            }}
          />
        </div>

        {/* Right vertical translucent button rail */}
        <div
          style={{
            position: 'relative',
            zIndex: 5,
            marginLeft: 'auto',
            marginTop: 'auto',
            marginBottom: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <button
            type="button"
            className="press"
            onClick={() => toggleLike(currentTrack)}
            style={{ ...railBtn, color: liked ? '#ff5c77' : '#fff' }}
            aria-label="Like"
          >
            <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
          </button>
          <button type="button" className="press" onClick={prevTrack} style={railBtn} aria-label="Previous">
            <SkipBack size={22} fill="currentColor" />
          </button>
          <button type="button" className="press" onClick={togglePlay} style={railBtn} aria-label="Play / Pause">
            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />}
          </button>
          <button type="button" className="press" onClick={nextTrack} style={railBtn} aria-label="Next">
            <SkipForward size={22} fill="currentColor" />
          </button>
        </div>

        {/* Bottom track title + lyric pill */}
        <div style={{ position: 'relative', zIndex: 5, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              type="button"
              className="icon-circle press"
              onClick={() => setLyricsOpen((v) => !v)}
              aria-label="Toggle lyrics"
            >
              <ChevronUp size={20} style={{ transform: lyricsOpen ? 'rotate(180deg)' : undefined, transition: 'transform 0.25s' }} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentTrack.title}
              </div>
              <div style={{ fontSize: 15, color: 'rgba(255,255,255,0.68)', fontWeight: 600 }}>
                {currentTrack.artist}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="press"
            onClick={() => setLyricsOpen((v) => !v)}
            style={{
              width: '100%',
              padding: '13px 16px',
              borderRadius: 16,
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.1)',
              backdropFilter: 'blur(20px)',
              textAlign: 'left',
              fontSize: 15.5,
              fontWeight: 800,
              color: '#fff',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {activeLine ? activeLine.text : 'Tap to view synced lyrics'}
          </button>
        </div>

        {/* Slide-up lyrics modal inside turntable */}
        {lyricsOpen && (
          <div
            style={{
              position: 'absolute',
              inset: '54px 16px 110px',
              zIndex: 8,
              borderRadius: 24,
              background: 'rgba(10,10,14,0.88)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(32px)',
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <LyricsView compact />
          </div>
        )}
      </div>
    </div>
  );
};

const railBtn: React.CSSProperties = {
  width: 62,
  height: 46,
  borderRadius: 999,
  background: 'rgba(255,255,255,0.14)',
  border: '1px solid rgba(255,255,255,0.12)',
  backdropFilter: 'blur(20px)',
  color: '#fff',
  display: 'grid',
  placeItems: 'center',
};
