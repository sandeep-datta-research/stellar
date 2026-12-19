import React, { useState } from 'react';
import { Heart, ListPlus, MoreHorizontal, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { Track } from '../types';
import { useMochy } from '../store/MochyContext';
import { formatTime } from '../utils';

interface TrackRowProps {
  track: Track;
  list?: Track[];
  index?: number;
  onRemove?: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({ track, list, index, onRemove }) => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    toggleLike,
    isLiked,
    addToQueue,
    playNext,
    playlists,
    addTrackToPlaylist,
    appearance,
  } = useMochy();

  const [menuOpen, setMenuOpen] = useState(false);
  const active = currentTrack?.id === track.id;
  const liked = isLiked(track.id);

  return (
    <div
      className={`track-row ${active ? 'active' : ''}`}
      onClick={() => (active ? togglePlay() : playTrack(track, list))}
      style={{ position: 'relative' }}
    >
      {typeof index === 'number' && (
        <span
          style={{
            width: 22,
            textAlign: 'center',
            fontSize: 13,
            fontWeight: 700,
            color: active ? 'var(--accent)' : 'var(--faint)',
            flexShrink: 0,
          }}
        >
          {active && isPlaying ? '♪' : index + 1}
        </span>
      )}

      <img className="track-row-art" src={track.artwork} alt={track.title} loading="lazy" referrerPolicy="no-referrer" />

      <div className="track-row-info">
        <div className="track-row-title" style={{ color: active ? '#fff' : undefined }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</span>
          {appearance.showQualityBadge && track.qualityBadge && (
            <span
              className={`quality-badge ${
                ['YTM', '320K', 'FULL', 'FLAC'].includes(track.qualityBadge) ? 'full' : ''
              }`}
            >
              {track.qualityBadge}
            </span>
          )}
        </div>
        <div className="track-row-sub">
          {track.artist}
          {track.album ? ` · ${track.album}` : ''}
        </div>
      </div>

      <span style={{ fontSize: 12.5, color: 'var(--faint)', fontVariantNumeric: 'tabular-nums', marginRight: 4 }}>
        {track.previewOnly ? '0:30' : formatTime(track.duration)}
      </span>

      <button
        type="button"
        className="mini-btn press"
        aria-label={liked ? 'Unlike' : 'Like'}
        onClick={(e) => {
          e.stopPropagation();
          toggleLike(track);
        }}
        style={{ color: liked ? '#ff5c77' : 'var(--soft)' }}
      >
        <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
      </button>

      <button
        type="button"
        className="mini-btn press"
        aria-label="More options"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
        }}
        style={{ color: 'var(--soft)' }}
      >
        <MoreHorizontal size={17} />
      </button>

      {menuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            right: 12,
            top: 52,
            zIndex: 35,
            minWidth: 200,
            padding: 6,
            borderRadius: 16,
            background: 'rgba(22,22,26,0.97)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.65)',
            backdropFilter: 'blur(24px)',
          }}
        >
          <button
            type="button"
            className="menu-opt"
            style={menuItemStyle}
            onClick={() => {
              active ? togglePlay() : playTrack(track, list);
              setMenuOpen(false);
            }}
          >
            {active && isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{active && isPlaying ? 'Pause' : 'Play now'}</span>
          </button>
          <button
            type="button"
            style={menuItemStyle}
            onClick={() => {
              playNext(track);
              setMenuOpen(false);
            }}
          >
            <Plus size={15} />
            <span>Play next</span>
          </button>
          <button
            type="button"
            style={menuItemStyle}
            onClick={() => {
              addToQueue(track);
              setMenuOpen(false);
            }}
          >
            <ListPlus size={15} />
            <span>Add to queue</span>
          </button>
          {playlists.length > 0 && (
            <>
              <div style={{ height: 1, background: 'var(--line)', margin: '5px 8px' }} />
              <div style={{ fontSize: 11, color: 'var(--faint)', padding: '2px 10px 4px', fontWeight: 700 }}>
                Add to playlist
              </div>
              {playlists.slice(0, 5).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  style={menuItemStyle}
                  onClick={() => {
                    addTrackToPlaylist(pl.id, track);
                    setMenuOpen(false);
                  }}
                >
                  <ListPlus size={14} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pl.name}</span>
                </button>
              ))}
            </>
          )}
          {onRemove && (
            <>
              <div style={{ height: 1, background: 'var(--line)', margin: '5px 8px' }} />
              <button
                type="button"
                style={{ ...menuItemStyle, color: '#ff6b5e' }}
                onClick={() => {
                  onRemove();
                  setMenuOpen(false);
                }}
              >
                <Trash2 size={15} />
                <span>Remove</span>
              </button>
            </>
          )}
          <div style={{ height: 1, background: 'var(--line)', margin: '5px 8px' }} />
          <button type="button" style={{ ...menuItemStyle, color: 'var(--soft)' }} onClick={() => setMenuOpen(false)}>
            <span>Close</span>
          </button>
        </div>
      )}
    </div>
  );
};

const menuItemStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 10px',
  borderRadius: 10,
  fontSize: 13.5,
  fontWeight: 600,
  textAlign: 'left',
  color: '#fff',
};
