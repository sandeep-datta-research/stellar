import React from 'react';
import { ChevronDown, Disc3, LayoutGrid, Smartphone, TabletSmartphone, X } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { PlayerStyle } from '../types';
import { DesktopPlayer } from './player/DesktopPlayer';
import { FlagshipPlayer } from './player/FlagshipPlayer';
import { TurntablePlayer } from './player/TurntablePlayer';
import { IpodPlayer } from './player/IpodPlayer';

const STYLES: { id: PlayerStyle; label: string; icon: React.ReactNode }[] = [
  { id: 'desktop', label: 'Desktop', icon: <LayoutGrid size={14} /> },
  { id: 'flagship', label: 'Flagship', icon: <Smartphone size={14} /> },
  { id: 'turntable', label: 'Turntable', icon: <Disc3 size={14} /> },
  { id: 'ipod', label: 'iPod', icon: <TabletSmartphone size={14} /> },
];

export const PlayerOverlay: React.FC = () => {
  const { playerOpen, setPlayerOpen, currentTrack, appearance, updateAppearance } = useMochy();

  if (!playerOpen || !currentTrack) return null;

  return (
    <div className="player-overlay" role="dialog" aria-label="Now Playing">
      {/* Shared ambient blurred cover backdrop */}
      {appearance.playerStyle !== 'ipod' && appearance.blurLevel !== 'off' && (
        <>
          <img className="player-ambient-bg" src={currentTrack.artwork} alt="" aria-hidden="true" />
          <div className="player-ambient-scrim" />
        </>
      )}

      {/* Top floating bar: Style switcher pills + Close */}
      <div
        style={{
          position: 'relative',
          zIndex: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 20px 0',
          gap: 12,
        }}
      >
        <button
          type="button"
          className="icon-circle press"
          onClick={() => setPlayerOpen(false)}
          aria-label="Collapse player"
        >
          <ChevronDown size={20} />
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: 4,
            borderRadius: 999,
            background: 'rgba(0,0,0,0.4)',
            border: '1px solid rgba(255,255,255,0.12)',
            backdropFilter: 'blur(20px)',
          }}
        >
          {STYLES.map((s) => {
            const active = appearance.playerStyle === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className="press"
                onClick={() => updateAppearance({ playerStyle: s.id })}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: active ? 'rgba(255,255,255,0.94)' : 'transparent',
                  color: active ? '#000' : 'rgba(255,255,255,0.75)',
                }}
              >
                {s.icon}
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="icon-circle press"
          onClick={() => setPlayerOpen(false)}
          aria-label="Close player"
        >
          <X size={18} />
        </button>
      </div>

      {appearance.playerStyle === 'desktop' && <DesktopPlayer />}
      {appearance.playerStyle === 'flagship' && <FlagshipPlayer />}
      {appearance.playerStyle === 'turntable' && <TurntablePlayer />}
      {appearance.playerStyle === 'ipod' && <IpodPlayer />}
    </div>
  );
};
