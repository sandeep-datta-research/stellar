import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronRight,
  Download,
  Info,
  Palette,
  Search as SearchIcon,
  SlidersHorizontal,
  Smartphone,
  User,
} from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { AppRoute } from '../types';

const ITEMS: { route: AppRoute; title: string; subtitle: string; icon: React.ReactNode; keywords: string }[] = [
  {
    route: 'audiolab',
    title: 'Audio Lab',
    subtitle: '10-band EQ, AutoEq, 8D Audio, Spatial, Reverb & Crossmix',
    icon: <SlidersHorizontal size={20} />,
    keywords: 'eq equalizer dsp 8d spatial reverb bass crossfade audio',
  },
  {
    route: 'styles',
    title: 'Player Styles',
    subtitle: 'Desktop Split, Flagship, Turntable vinyl & iPod Classic',
    icon: <Smartphone size={20} />,
    keywords: 'theme style flagship turntable ipod desktop player',
  },
  {
    route: 'customize',
    title: 'Customisation',
    subtitle: 'Cover rounding, blur intensity, accent color & lyrics scale',
    icon: <Palette size={20} />,
    keywords: 'customize rounding blur animation accent lyrics badge',
  },
  {
    route: 'stats',
    title: "Stats & 2026 Re'cap",
    subtitle: 'Listening time, month timeline & dominant genre donut',
    icon: <BarChart3 size={20} />,
    keywords: 'stats recap chart genre listening time history',
  },
  {
    route: 'profile',
    title: 'Profile ID Card',
    subtitle: 'Edit your Stellar ID card, handle & avatar',
    icon: <User size={20} />,
    keywords: 'profile user avatar name card id',
  },
  {
    route: 'about',
    title: 'About & Credits',
    subtitle: 'Based on Mochy Music by realidkroo · GPL-3.0 open-source credits',
    icon: <Info size={20} />,
    keywords: 'about credits license gpl stellar mochy realidkroo github',
  },
];

export const SettingsScreen: React.FC = () => {
  const { setRoute } = useMochy();
  const [search, setSearch] = useState('');
  const [installPrompt, setInstallPrompt] = useState<boolean>(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? ITEMS.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.subtitle.toLowerCase().includes(q) ||
          i.keywords.includes(q)
      )
    : ITEMS;

  return (
    <div>
      <header className="mochy-topbar">
        <button type="button" className="mochy-topbar-logo press" onClick={() => setRoute('home')}>
          <img src="/logo.svg" alt="Stellar" />
          <span>Stellar</span>
        </button>
        <button type="button" className="icon-circle press" onClick={() => setRoute('profile')} aria-label="Profile">
          <User size={18} />
        </button>
      </header>

      <div className="page-wrap">
        <h1 className="page-title">Settings</h1>

        <div className="search-pill" style={{ marginBottom: 20 }}>
          <SearchIcon size={18} color="var(--faint)" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settings"
          />
        </div>

        {/* Recommended item card (matches app-settings.webp) */}
        {!q && (
          <button
            type="button"
            className="mochy-card press"
            onClick={() => setRoute('audiolab')}
            style={{ width: '100%', textAlign: 'left', marginBottom: 20 }}
          >
            <div style={{ fontSize: 12.5, color: 'var(--soft)', marginBottom: 14, fontWeight: 600 }}>
              Recommended item
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div className="settings-row-icon" style={{ width: 52, height: 52 }}>
                <BarChart3 size={22} />
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>Configure Equalizer settings</div>
                <div style={{ fontSize: 13, color: 'var(--soft)', marginTop: 2 }}>Settings › Audio Lab</div>
              </div>
            </div>
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((item) => (
            <button
              key={item.route}
              type="button"
              className="settings-row press"
              onClick={() => setRoute(item.route)}
            >
              <div className="settings-row-icon">{item.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{item.title}</div>
                <div style={{ fontSize: 13, color: 'var(--soft)', marginTop: 2 }}>{item.subtitle}</div>
              </div>
              <ChevronRight size={19} color="var(--faint)" />
            </button>
          ))}
        </div>

        {/* Get Stellar App (Mobile & Desktop) */}
        {!q && (
          <button
            type="button"
            className="settings-row press"
            onClick={() => setRoute('download')}
            style={{ marginTop: 14, borderColor: 'rgba(255,255,255,0.16)' }}
          >
            <div className="settings-row-icon" style={{ background: 'rgba(255,255,255,0.14)' }}>
              <Download size={20} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 800 }}>Get Stellar App</div>
              <div style={{ fontSize: 13, color: 'var(--soft)', marginTop: 2 }}>
                {installPrompt
                  ? 'Install directly on this phone or computer in 1 tap'
                  : 'Download / install for Android, iPhone, Windows, Mac & Linux'}
              </div>
            </div>
            <ChevronRight size={19} color="var(--faint)" />
          </button>
        )}
        <div style={{ textAlign: 'center', color: 'var(--faint)', fontSize: 12.5, fontWeight: 600, marginTop: 26 }}>
          Stellar v10.4.0 · Built by Sandeep
        </div>
      </div>
    </div>
  );
};
