import React from 'react';
import { Home, Library, Pause, Play, Search, SkipForward } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { AppRoute } from '../types';

const NAV_TABS: { id: AppRoute; label: string; routes: AppRoute[] }[] = [
  { id: 'home', label: 'Home', routes: ['home'] },
  { id: 'search', label: 'Search', routes: ['search'] },
  { id: 'library', label: 'Library', routes: ['library'] },
  {
    id: 'settings',
    label: 'Stellar',
    routes: ['settings', 'audiolab', 'customize', 'styles', 'stats', 'profile', 'download', 'about'],
  },
];

export const BottomDock: React.FC = () => {
  const { route, setRoute, currentTrack, isPlaying, togglePlay, nextTrack, setPlayerOpen, currentTime, duration } =
    useMochy();

  const activeIdx = Math.max(
    0,
    NAV_TABS.findIndex((t) => t.routes.includes(route))
  );
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="floating-dock">
      {currentTrack && (
        <div
          className="mini-player press"
          onClick={() => setPlayerOpen(true)}
          role="button"
          tabIndex={0}
          aria-label="Open now playing"
        >
          <img className="mini-player-art" src={currentTrack.artwork} alt={currentTrack.title} />
          <div className="mini-player-meta">
            <div className="mini-player-title">{currentTrack.title}</div>
            <div className="mini-player-artist">{currentTrack.artist}</div>
          </div>
          <div className="mini-player-btns">
            <button
              type="button"
              className="mini-btn press"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
            >
              {isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
            </button>
            <button
              type="button"
              className="mini-btn press"
              aria-label="Next track"
              onClick={(e) => {
                e.stopPropagation();
                nextTrack();
              }}
            >
              <SkipForward size={20} fill="currentColor" />
            </button>
          </div>
          <div className="mini-player-progress" style={{ width: `${progress}%` }} />
        </div>
      )}

      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="bottom-nav-pill" style={{ transform: `translateX(${activeIdx * 100}%)` }} />
        {NAV_TABS.map((tab) => {
          const active = tab.routes.includes(route);
          return (
            <button
              key={tab.id}
              type="button"
              className={active ? 'active press' : 'press'}
              aria-label={tab.label}
              onClick={() => setRoute(tab.id)}
            >
              {tab.id === 'home' && <Home size={22} strokeWidth={active ? 2.4 : 1.9} />}
              {tab.id === 'search' && <Search size={22} strokeWidth={active ? 2.4 : 1.9} />}
              {tab.id === 'library' && <Library size={22} strokeWidth={active ? 2.3 : 1.9} />}
              {tab.id === 'settings' && (
                <img
                  src="/logo.svg"
                  alt="Stellar"
                  style={{
                    width: 22,
                    height: 22,
                    opacity: active ? 1 : 0.65,
                    transition: 'opacity 0.2s ease',
                  }}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
