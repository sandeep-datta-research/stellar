import React from 'react';
import { Check, ChevronLeft, Disc3, LayoutGrid, Smartphone, TabletSmartphone } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { PlayerStyle } from '../types';

const STYLE_CARDS: {
  id: PlayerStyle;
  name: string;
  desc: string;
  previewBg: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'desktop',
    name: 'Desktop Split',
    desc: 'Ambient blurred art on the left, live word-timed Flow Lyrics on the right.',
    previewBg: 'linear-gradient(135deg, #2e1a47 0%, #111114 60%, #1b2838 100%)',
    icon: <LayoutGrid size={28} />,
  },
  {
    id: 'flagship',
    name: 'Flagship',
    desc: 'Edge-to-edge cover art melting into frosted blur with chunky controls & lyric pill.',
    previewBg: 'linear-gradient(180deg, #4338ca 0%, #1e1b4b 58%, #09090b 100%)',
    icon: <Smartphone size={28} />,
  },
  {
    id: 'turntable',
    name: 'Turntable',
    desc: 'Rotating matte-black vinyl record with etched track text & pivoting metallic tonearm.',
    previewBg: 'radial-gradient(circle at 25% 45%, #27272a 0%, #09090b 65%)',
    icon: <Disc3 size={28} />,
  },
  {
    id: 'ipod',
    name: 'iPod Classic',
    desc: 'Brushed aluminum body, Aqua progress bar & real interactive click wheel.',
    previewBg: 'linear-gradient(145deg, #f3f4f6 0%, #d4d4d8 60%, #a1a1aa 100%)',
    icon: <TabletSmartphone size={28} />,
  },
];

export const StylesScreen: React.FC = () => {
  const { setRoute, appearance, updateAppearance, setPlayerOpen, currentTrack, trending, playTrack } = useMochy();

  const applyAndPreview = (style: PlayerStyle) => {
    updateAppearance({ playerStyle: style });
    if (!currentTrack && trending.length) {
      playTrack(trending[0], trending);
    }
    setPlayerOpen(true);
  };

  return (
    <div>
      <header className="mochy-topbar">
        <button type="button" className="icon-circle press" onClick={() => setRoute('settings')} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
      </header>

      <div className="page-wrap">
        <h1 className="page-title">Player Styles</h1>
        <p style={{ color: 'var(--soft)', marginTop: -10, marginBottom: 24, fontSize: 14.5 }}>
          Pick your Now Playing layout — you can also switch on the fly inside the player.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
          {STYLE_CARDS.map((card) => {
            const active = appearance.playerStyle === card.id;
            const light = card.id === 'ipod';
            return (
              <div
                key={card.id}
                className="mochy-card"
                style={{
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  borderColor: active ? '#fff' : undefined,
                }}
              >
                <div
                  style={{
                    height: 220,
                    borderRadius: 20,
                    background: card.previewBg,
                    color: light ? '#111' : '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {card.icon}
                  {active && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        right: 12,
                        padding: '4px 10px',
                        borderRadius: 999,
                        background: light ? '#111' : '#fff',
                        color: light ? '#fff' : '#000',
                        fontSize: 11.5,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Check size={13} /> Active
                    </div>
                  )}
                </div>

                <div style={{ padding: '0 4px' }}>
                  <div style={{ fontSize: 19, fontWeight: 800 }}>{card.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--soft)', marginTop: 4, minHeight: 38 }}>{card.desc}</div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-pill-soft press"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => applyAndPreview(card.id)}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    className="btn-pill press"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => updateAppearance({ playerStyle: card.id })}
                  >
                    {active ? 'Selected' : 'Set'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
