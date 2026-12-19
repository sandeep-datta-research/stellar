import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, Save, X } from 'lucide-react';
import { useMochy } from '../store/MochyContext';

interface LyricsViewProps {
  compact?: boolean;
  align?: 'left' | 'center';
}

export const LyricsView: React.FC<LyricsViewProps> = ({ compact = false, align = 'left' }) => {
  const { lyrics, lyricsLoading, currentTime, seek, currentTrack, setCustomLyrics, appearance } = useMochy();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLDivElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const synced = lyrics?.synced || [];

  const activeIdx = useMemo(() => {
    if (!synced.length) return -1;
    let idx = 0;
    for (let i = 0; i < synced.length; i++) {
      if (currentTime >= synced[i].time - 0.15) idx = i;
      else break;
    }
    return idx;
  }, [synced, currentTime]);

  useEffect(() => {
    if (activeRef.current && containerRef.current) {
      const container = containerRef.current;
      const el = activeRef.current;
      const target = el.offsetTop - container.clientHeight * 0.36 + el.clientHeight / 2;
      container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  }, [activeIdx]);

  if (!currentTrack) return null;

  if (editing) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', padding: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong style={{ fontSize: 15 }}>Edit / Paste LRC Lyrics</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-pill press"
              style={{ padding: '7px 14px', fontSize: 13 }}
              onClick={() => {
                setCustomLyrics(currentTrack.id, draft);
                setEditing(false);
              }}
            >
              <Save size={14} /> Save
            </button>
            <button type="button" className="icon-circle" onClick={() => setEditing(false)}>
              <X size={16} />
            </button>
          </div>
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="[00:00.00]Paste synced LRC lyrics here..."
          style={{
            flex: 1,
            width: '100%',
            minHeight: 220,
            padding: 14,
            borderRadius: 18,
            background: 'rgba(0,0,0,0.45)',
            border: '1px solid rgba(255,255,255,0.16)',
            color: '#fff',
            fontFamily: 'var(--mono)',
            fontSize: 13,
            resize: 'none',
            outline: 'none',
          }}
        />
      </div>
    );
  }

  const fontSize = (compact ? 22 : 30) * appearance.lyricsSize;

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: compact ? '20px 6px 40px' : '90px 12px 160px',
          maskImage: 'linear-gradient(180deg, transparent 0%, black 14%, black 84%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, black 14%, black 84%, transparent 100%)',
          scrollbarWidth: 'none',
          textAlign: align,
        }}
      >
        {lyricsLoading && (
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 18, fontWeight: 700, paddingTop: 60 }}>
            Finding synced lyrics...
          </div>
        )}

        {!lyricsLoading && lyrics?.instrumental && (
          <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: 24, fontWeight: 800, paddingTop: 60 }}>
            ♪ Instrumental track ♪
          </div>
        )}

        {!lyricsLoading && synced.length > 0 && (
          <div>
            {synced.map((line, idx) => {
              const isActive = idx === activeIdx;
              const dist = Math.abs(idx - activeIdx);
              const blurPx =
                appearance.blurLevel === 'off' ? 0 : isActive ? 0 : Math.min(2.2, Math.max(0.4, (dist - 0.5) * 0.7));
              const opacity = isActive ? 1 : Math.max(0.32, 0.66 - dist * 0.1);

              return (
                <div
                  key={`${idx}-${line.time}`}
                  ref={isActive ? activeRef : undefined}
                  className={`lyrics-line ${isActive ? 'active' : 'inactive'}`}
                  onClick={() => seek(line.time)}
                  style={{
                    fontSize: `${fontSize}px`,
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                    opacity,
                    transformOrigin: align === 'center' ? 'center' : 'left center',
                  }}
                >
                  {isActive && line.words && line.words.length > 1 ? (
                    <span>
                      {line.words.map((w, wi) => {
                        const lit = currentTime >= w.time - 0.08;
                        return (
                          <span
                            key={wi}
                            style={{
                              color: lit ? '#ffffff' : 'rgba(255,255,255,0.45)',
                              transition: 'color 0.18s ease',
                              marginRight: '0.24em',
                              display: 'inline-block',
                            }}
                          >
                            {w.text}
                          </span>
                        );
                      })}
                    </span>
                  ) : (
                    line.text
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!lyricsLoading && synced.length === 0 && lyrics?.plain && (
          <div
            style={{
              whiteSpace: 'pre-wrap',
              fontSize: compact ? 17 : 22,
              fontWeight: 700,
              lineHeight: 1.75,
              color: 'rgba(255,255,255,0.82)',
            }}
          >
            {lyrics.plain}
          </div>
        )}

        {!lyricsLoading && !lyrics?.instrumental && synced.length === 0 && !lyrics?.plain && (
          <div style={{ paddingTop: 50, color: 'rgba(255,255,255,0.62)' }}>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>No lyrics available</div>
            <div style={{ fontSize: 14, marginBottom: 16 }}>
              Lyrics aren't available for this track yet. You can add your own anytime.
            </div>
            <button
              type="button"
              className="btn-pill-soft press"
              onClick={() => {
                setDraft(currentTrack.lyricsOverride || '');
                setEditing(true);
              }}
            >
              <Edit3 size={14} /> Add lyrics
            </button>
          </div>
        )}
      </div>

      {!lyricsLoading && (synced.length > 0 || lyrics?.plain) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: 'rgba(255,255,255,0.45)',
            padding: '4px 8px 0',
          }}
        >
          <span>{synced.length > 0 ? 'Synced lyrics' : 'Lyrics'}</span>
          <button
            type="button"
            onClick={() => {
              setDraft(currentTrack.lyricsOverride || synced.map((s) => s.text).join('\n'));
              setEditing(true);
            }}
            style={{ color: 'rgba(255,255,255,0.65)', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}
          >
            <Edit3 size={12} /> Edit
          </button>
        </div>
      )}
    </div>
  );
};
