import React from 'react';
import { Trash2, X } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { formatTime } from '../utils';

export const QueueDrawer: React.FC = () => {
  const { queueOpen, setQueueOpen, queue, queueIndex, playTrack, removeFromQueue, clearQueue, isPlaying } = useMochy();

  if (!queueOpen) return null;

  return (
    <div className="sheet-backdrop" onClick={() => setQueueOpen(false)}>
      <div className="sheet-drawer" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em' }}>Queue</h2>
            <div style={{ fontSize: 12.5, color: 'var(--soft)', marginTop: 2 }}>
              {queue.length} track{queue.length === 1 ? '' : 's'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-pill-soft press"
              style={{ padding: '7px 14px', fontSize: 12.5 }}
              onClick={clearQueue}
            >
              <Trash2 size={14} /> Clear
            </button>
            <button type="button" className="icon-circle press" onClick={() => setQueueOpen(false)} aria-label="Close queue">
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {queue.length === 0 ? (
            <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--faint)', fontSize: 14 }}>
              Your queue is empty. Play a song from Home or Search!
            </div>
          ) : (
            queue.map((track, idx) => {
              const current = idx === queueIndex;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  className={`track-row ${current ? 'active' : ''}`}
                  onClick={() => playTrack(track)}
                >
                  <img className="track-row-art" src={track.artwork} alt={track.title} />
                  <div className="track-row-info">
                    <div className="track-row-title" style={{ color: current ? 'var(--accent)' : '#fff' }}>
                      {current && isPlaying ? '♪ ' : ''}
                      {track.title}
                    </div>
                    <div className="track-row-sub">{track.artist}</div>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--faint)' }}>
                    {track.previewOnly ? '0:30' : formatTime(track.duration)}
                  </span>
                  {!current && (
                    <button
                      type="button"
                      className="mini-btn"
                      aria-label="Remove from queue"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(idx);
                      }}
                      style={{ color: 'var(--faint)' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
