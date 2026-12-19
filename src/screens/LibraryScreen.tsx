import React, { useMemo, useRef, useState } from 'react';
import { FolderPlus, Heart, Music2, Plus, Search as SearchIcon, Trash2, Upload, User } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { Playlist, Track } from '../types';
import { TrackRow } from '../components/TrackRow';

type LibFilter = 'all' | 'local' | 'liked' | 'playlists' | 'history';

export const LibraryScreen: React.FC = () => {
  const {
    setRoute,
    localTracks,
    likedIds,
    allTracksMap,
    recentIds,
    playlists,
    importFiles,
    removeLocalTrack,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    playTrack,
  } = useMochy();

  const [filter, setFilter] = useState<LibFilter>('all');
  const [search, setSearch] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [showPlForm, setShowPlForm] = useState(false);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const likedTracks = useMemo(
    () => likedIds.map((id) => allTracksMap.get(id)).filter((t): t is Track => Boolean(t)),
    [likedIds, allTracksMap]
  );

  const historyTracks = useMemo(
    () => recentIds.map((id) => allTracksMap.get(id)).filter((t): t is Track => Boolean(t)),
    [recentIds, allTracksMap]
  );

  const combinedAll = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of localTracks) map.set(t.id, t);
    for (const t of likedTracks) map.set(t.id, t);
    return Array.from(map.values());
  }, [localTracks, likedTracks]);

  const filterList = (items: Track[]) => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  };

  const activePlaylist = selectedPlaylist
    ? playlists.find((p) => p.id === selectedPlaylist.id) || null
    : null;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          importFiles(e.dataTransfer.files);
        }
      }}
    >
      <header className="mochy-topbar">
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--faint)', letterSpacing: '0.04em' }}>COLLECTION</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="icon-circle press"
            onClick={() => setShowPlForm((v) => !v)}
            aria-label="New playlist"
            title="New playlist"
          >
            <FolderPlus size={18} />
          </button>
          <button type="button" className="icon-circle press" onClick={() => setRoute('profile')} aria-label="Profile">
            <User size={18} />
          </button>
        </div>
      </header>

      <div className="page-wrap">
        <h1 className="page-title">Library</h1>

        <div className="search-pill">
          <SearchIcon size={18} color="var(--faint)" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your library"
          />
        </div>

        {/* Filter pills (matches app-library.webp) */}
        <div className="chip-row" style={{ marginTop: 14 }}>
          {[
            { id: 'all', label: 'All' },
            { id: 'local', label: `Local (${localTracks.length})` },
            { id: 'liked', label: `Liked (${likedTracks.length})` },
            { id: 'playlists', label: `Playlists (${playlists.length})` },
            { id: 'history', label: 'History' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip press ${filter === tab.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedPlaylist(null);
                setFilter(tab.id as LibFilter);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Create Playlist Form */}
        {showPlForm && (
          <div className="mochy-card" style={{ marginTop: 16, display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              type="text"
              value={newPlName}
              onChange={(e) => setNewPlName(e.target.value)}
              placeholder="Playlist name..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newPlName.trim()) {
                  createPlaylist(newPlName);
                  setNewPlName('');
                  setShowPlForm(false);
                  setFilter('playlists');
                }
              }}
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid var(--line-strong)',
                borderRadius: 12,
                padding: '10px 14px',
                outline: 'none',
                fontSize: 14.5,
              }}
            />
            <button
              type="button"
              className="btn-pill press"
              onClick={() => {
                if (!newPlName.trim()) return;
                createPlaylist(newPlName);
                setNewPlName('');
                setShowPlForm(false);
                setFilter('playlists');
              }}
            >
              <Plus size={16} /> Create
            </button>
          </div>
        )}

        {/* Import your music here! card (matches app-library.webp) */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.flac,.wav,.ogg,.m4a,.aac,.opus"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.length) importFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div
          className="mochy-card press"
          onClick={() => fileInputRef.current?.click()}
          style={{
            marginTop: 18,
            cursor: 'pointer',
            borderColor: dragOver ? 'var(--accent)' : undefined,
            background: dragOver ? 'rgba(245,226,122,0.08)' : undefined,
          }}
        >
          <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
            {[
              { bg: '#fa2d48', label: 'MP3' },
              { bg: '#111113', label: 'FLAC' },
              { bg: '#ff0033', label: 'WAV' },
              { bg: '#1db954', label: 'OGG' },
              { bg: '#5865f2', label: 'M4A' },
            ].map((b) => (
              <div
                key={b.label}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: b.bg,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 11,
                  fontWeight: 900,
                  border: '1px solid rgba(255,255,255,0.14)',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
                }}
              >
                {b.label}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.03em' }}>
                Import your music here!
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--soft)', marginTop: 3 }}>
                Click or drop audio files — saved locally in IndexedDB with full Audio Lab DSP.
              </div>
            </div>
            <div className="icon-circle" style={{ width: 46, height: 46 }}>
              <Upload size={20} />
            </div>
          </div>
        </div>

        {/* Selected Playlist Detail View */}
        {activePlaylist && (
          <section style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedPlaylist(null)}
                  style={{ fontSize: 13, color: 'var(--soft)', marginBottom: 4 }}
                >
                  ← Back to Playlists
                </button>
                <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{activePlaylist.name}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-pill press"
                  onClick={() => {
                    const tracks = activePlaylist.trackIds
                      .map((id) => allTracksMap.get(id))
                      .filter((t): t is Track => Boolean(t));
                    if (tracks.length) playTrack(tracks[0], tracks);
                  }}
                >
                  Play all
                </button>
                <button
                  type="button"
                  className="icon-circle press"
                  onClick={() => {
                    deletePlaylist(activePlaylist.id);
                    setSelectedPlaylist(null);
                  }}
                  style={{ color: '#ff6b5e' }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
            {(() => {
              const tracks = activePlaylist.trackIds
                .map((id) => allTracksMap.get(id))
                .filter((t): t is Track => Boolean(t));
              if (!tracks.length) {
                return (
                  <div className="mochy-card" style={{ textAlign: 'center', color: 'var(--soft)', padding: 36 }}>
                    Playlist is empty. Tap ⋯ on any song to add it here.
                  </div>
                );
              }
              return tracks.map((t, idx) => (
                <TrackRow
                  key={t.id}
                  track={t}
                  list={tracks}
                  index={idx}
                  onRemove={() => removeTrackFromPlaylist(activePlaylist.id, t.id)}
                />
              ));
            })()}
          </section>
        )}

        {/* Playlists Grid */}
        {!activePlaylist && filter === 'playlists' && (
          <section style={{ marginTop: 22 }}>
            {playlists.length === 0 ? (
              <div className="mochy-card" style={{ textAlign: 'center', color: 'var(--soft)', padding: 40 }}>
                No playlists yet. Click the folder icon above to make one!
              </div>
            ) : (
              <div className="track-grid">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="album-card press"
                    onClick={() => setSelectedPlaylist(pl)}
                  >
                    <div
                      className="album-card-art-wrap"
                      style={{
                        display: 'grid',
                        placeItems: 'center',
                        background: 'linear-gradient(135deg, #27272a, #111113)',
                      }}
                    >
                      {pl.artwork ? (
                        <img src={pl.artwork} alt={pl.name} />
                      ) : (
                        <Music2 size={44} color="rgba(255,255,255,0.35)" />
                      )}
                    </div>
                    <div className="album-card-title">{pl.name}</div>
                    <div className="album-card-sub">
                      {pl.trackIds.length} track{pl.trackIds.length === 1 ? '' : 's'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Track lists */}
        {!activePlaylist && filter !== 'playlists' && (
          <section style={{ marginTop: 22 }}>
            {(() => {
              const source =
                filter === 'local'
                  ? localTracks
                  : filter === 'liked'
                  ? likedTracks
                  : filter === 'history'
                  ? historyTracks
                  : combinedAll;
              const items = filterList(source);
              if (!items.length) {
                return (
                  <div style={{ textAlign: 'center', color: 'var(--soft)', padding: '52px 16px', fontSize: 15 }}>
                    {filter === 'liked' ? (
                      <>
                        <Heart size={28} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
                        <div>No liked songs yet. Tap the heart on any track to save it here.</div>
                      </>
                    ) : (
                      'Nothing here yet. Import your music above or like songs to fill your library.'
                    )}
                  </div>
                );
              }
              return items.map((t, idx) => (
                <TrackRow
                  key={`${t.id}-${idx}`}
                  track={t}
                  list={items}
                  index={idx}
                  onRemove={t.source === 'local' ? () => removeLocalTrack(t) : undefined}
                />
              ));
            })()}
          </section>
        )}
      </div>
    </div>
  );
};
