import React, { useMemo } from 'react';
import { ArrowRight, ChevronRight, Download, Pause, Play, RefreshCw, Sparkles, User } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { Track } from '../types';
import { TrackRow } from '../components/TrackRow';

export const HomeScreen: React.FC = () => {
  const {
    trending,
    discoverTracks,
    recentIds,
    allTracksMap,
    localTracks,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    setPlayerOpen,
    setRoute,
    isLoadingCatalog,
    refreshHome,
  } = useMochy();

  const recentTracks = useMemo(
    () => recentIds.map((id) => allTracksMap.get(id)).filter((t): t is Track => Boolean(t)),
    [recentIds, allTracksMap]
  );

  const heroTrack = recentTracks[0] || trending[0] || localTracks[0] || null;

  const renderCardRail = (items: Track[], list: Track[]) => (
    <div className="card-rail">
      {items.map((track) => {
        const active = currentTrack?.id === track.id;
        return (
          <div
            key={track.id}
            className={`album-card press ${active ? 'playing' : ''}`}
            onClick={() => (active ? togglePlay() : playTrack(track, list))}
          >
            <div className="album-card-art-wrap">
              <img src={track.artwork} alt={track.title} loading="lazy" referrerPolicy="no-referrer" />
              <div className="album-card-play">
                {active && isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />}
              </div>
            </div>
            <div className="album-card-title">{track.title}</div>
            <div className="album-card-sub">{track.artist}</div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div style={{ position: 'relative' }}>
      {/* Top overlay bar (matches app-home.webp) */}
      <header className="mochy-topbar">
        <button type="button" className="mochy-topbar-logo press" onClick={() => setRoute('home')}>
          <img src="/logo.svg" alt="Stellar" />
          <span>Stellar</span>
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn-pill-soft press"
            style={{ padding: '0 14px', height: 40, fontSize: 13 }}
            onClick={() => setRoute('download')}
            aria-label="Download Stellar App"
          >
            <Download size={15} /> Get App
          </button>
          <button
            type="button"
            className="icon-circle press"
            onClick={refreshHome}
            aria-label="Refresh feed"
            title="Refresh feed"
          >
            <RefreshCw size={17} />
          </button>
          <button type="button" className="icon-circle press" onClick={() => setRoute('profile')} aria-label="Profile">
            <User size={18} />
          </button>
        </div>
      </header>

      <div className="page-wrap">
        {/* Hero Banner */}
        {heroTrack ? (
          <section className="hero-banner">
            <img className="hero-banner-bg" src={heroTrack.artwork} alt="" aria-hidden="true" referrerPolicy="no-referrer" />
            <div className="hero-banner-scrim" />
            <div className="hero-content">
              <div style={{ flex: 1, minWidth: 240 }}>
                <div className="hero-eyebrow">
                  {recentTracks.length ? 'Because you listen to' : 'Featured pick'} <b>{heroTrack.artist}</b>
                </div>
                <h1 className="hero-title">
                  {heroTrack.title}
                </h1>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="btn-pill press"
                    onClick={() => {
                      playTrack(heroTrack, trending.length ? trending : [heroTrack]);
                      setPlayerOpen(true);
                    }}
                  >
                    <Play size={16} fill="currentColor" /> Play now
                  </button>
                  <button
                    type="button"
                    className="btn-pill-soft press"
                    onClick={() => setPlayerOpen(true)}
                  >
                    View <ArrowRight size={15} />
                  </button>
                </div>
              </div>
              <img className="hero-art" src={heroTrack.artwork} alt={heroTrack.title} referrerPolicy="no-referrer" />
            </div>
          </section>
        ) : (
          <div className="mochy-card" style={{ marginTop: 18, padding: 36, textAlign: 'center' }}>
            <Sparkles size={28} style={{ margin: '0 auto 12px', opacity: 0.7 }} />
            <h2 style={{ margin: '0 0 8px' }}>Loading your music feed...</h2>
            <p style={{ margin: 0, color: 'var(--soft)', fontSize: 14 }}>
              Connecting to open streaming sources. You can also drop local files in Library.
            </p>
          </div>
        )}

        {/* Recently Played */}
        {recentTracks.length > 0 && (
          <section>
            <div className="section-head">
              <h2>
                Recently Played <ChevronRight size={19} color="var(--soft)" />
              </h2>
            </div>
            {renderCardRail(recentTracks.slice(0, 12), recentTracks)}
          </section>
        )}

        {/* Local Files */}
        {localTracks.length > 0 && (
          <section>
            <div className="section-head">
              <h2 onClick={() => setRoute('library')} style={{ cursor: 'pointer' }}>
                From Your Device <ChevronRight size={19} color="var(--soft)" />
              </h2>
            </div>
            {renderCardRail(localTracks.slice(0, 12), localTracks)}
          </section>
        )}

        {/* Trending Now */}
        <section>
          <div className="section-head">
            <h2>
              Trending Now <ChevronRight size={19} color="var(--soft)" />
            </h2>
            <span style={{ fontSize: 12.5, color: 'var(--faint)', fontWeight: 600 }}>
              {isLoadingCatalog ? 'Loading...' : 'Top picks'}
            </span>
          </div>
          {trending.length > 0 && renderCardRail(trending.slice(0, 12), trending)}
        </section>

        {/* Discover / Quick Picks list */}
        <section>
          <div className="section-head">
            <h2>
              Quick Picks <ChevronRight size={19} color="var(--soft)" />
            </h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {(discoverTracks.length ? discoverTracks : trending).slice(0, 10).map((t, i) => (
              <TrackRow key={t.id} track={t} list={discoverTracks.length ? discoverTracks : trending} index={i} />
            ))}
          </div>
        </section>

        <footer style={{ textAlign: 'center', color: 'var(--faint)', fontSize: 12.5, fontWeight: 600, marginTop: 32 }}>
          Stellar · Built by Sandeep
        </footer>
      </div>
    </div>
  );
};
