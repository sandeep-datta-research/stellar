import React from 'react';
import { ChevronLeft, ExternalLink, Heart } from 'lucide-react';
import { useMochy } from '../store/MochyContext';

const CREDITS = [
  { name: 'Mochy Music', by: 'realidkroo', url: 'https://github.com/realidkroo/Mochy-Music', note: 'Original open-source Android music player, UI, player styles & Audio Lab concept.' },
  { name: 'ViviMusic', by: 'vivizzz007Z', url: 'https://github.com/vivizzz007/vivi-music', note: 'Base app Mochy Music forked from.' },
  { name: 'Metrolist', by: 'Mostafa Alagamy', url: 'https://github.com/mostafaalagamy/Metrolist', note: 'Base Android framework.' },
  { name: 'SimpMusic', by: 'maxrave-dev', url: 'https://github.com/maxrave-dev/SimpMusic', note: 'Lyrics API provider inspiration.' },
  { name: 'ArchiveTune', by: 'Rukamori', url: 'https://github.com/rukamori/ArchiveTune', note: 'Design & architectural inspiration.' },
  { name: 'RiMusic / InnerTube', by: 'fast4x', url: 'https://github.com/fast4x/RiMusic', note: 'InnerTube service wrapper.' },
  { name: 'LRCLIB', by: 'tranxuanthang', url: 'https://lrclib.net/', note: 'Free synchronized LRC lyrics powering this web player.' },
  { name: 'AutoEq', by: 'Jaakko Pasanen', url: 'https://autoeq.app', note: 'Headphone equalizer targets.' },
  { name: 'lrc.red', by: 'lrc.red', url: 'https://lrc.red', note: 'Word-timed lyrics project.' },
];

export const AboutScreen: React.FC = () => {
  const { setRoute } = useMochy();

  return (
    <div className="mochy-dots" style={{ minHeight: '100%' }}>
      <header className="mochy-topbar" style={{ background: 'transparent' }}>
        <button type="button" className="icon-circle press" onClick={() => setRoute('settings')} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
      </header>

      <div className="page-wrap">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <img src="/logo.svg" alt="Stellar" style={{ width: 54, height: 54 }} />
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>Stellar</h1>
            <div style={{ color: 'var(--soft)', fontSize: 14, fontWeight: 600 }}>
              Music Player · v10.4.0 · GPL-3.0 · Built by Sandeep
            </div>
          </div>
        </div>

        <div className="mochy-card" style={{ marginBottom: 16 }}>
          <p style={{ margin: 0, lineHeight: 1.7, color: 'rgba(255,255,255,0.88)', fontSize: 14.5 }}>
            <b>Stellar</b> started life as a web adaptation of <b>Mochy Music</b> by <b>realidkroo</b> (
            <a href="https://github.com/realidkroo/Mochy-Music" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
              github.com/realidkroo/Mochy-Music
            </a>
            ). Free and open source under the GNU General Public License v3.0 — no paywalls, no ads, no tracking.
          </p>
        </div>

        <h2 style={{ fontSize: 18, fontWeight: 800, margin: '24px 0 12px' }}>
          Credits & Open Source <Heart size={15} style={{ display: 'inline', color: '#ff5c77', marginLeft: 4 }} />
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {CREDITS.map((c) => (
            <a
              key={c.name}
              href={c.url}
              target="_blank"
              rel="noreferrer"
              className="settings-row press"
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 800 }}>
                  {c.name} <span style={{ fontWeight: 500, color: 'var(--soft)', fontSize: 13 }}>by {c.by}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--soft)', marginTop: 2 }}>{c.note}</div>
              </div>
              <ExternalLink size={16} color="var(--faint)" />
            </a>
          ))}
        </div>

        <div style={{ textAlign: 'center', color: 'var(--faint)', fontSize: 13, fontWeight: 600, marginTop: 28 }}>
          Built by Sandeep
        </div>
      </div>
    </div>
  );
};
