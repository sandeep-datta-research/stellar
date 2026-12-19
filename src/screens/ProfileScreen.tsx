import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { formatDurationHM } from '../utils';

export const ProfileScreen: React.FC = () => {
  const { setRoute, profile, updateProfile, listenHistory } = useMochy();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const avatarInput = useRef<HTMLInputElement | null>(null);

  const totalSec = useMemo(
    () => listenHistory.reduce((acc, ev) => acc + ev.seconds, 0),
    [listenHistory]
  );
  const { h, m } = formatDurationHM(totalSec);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfile({ avatarDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mochy-dots" style={{ minHeight: '100%' }}>
      <header className="mochy-topbar" style={{ background: 'transparent' }}>
        <button type="button" className="icon-circle press" onClick={() => setRoute('home')} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
        <img src="/logo.svg" alt="Stellar" style={{ width: 26, height: 26 }} />
      </header>

      <div className="page-wrap">
        <h1 className="page-title" style={{ marginBottom: 22 }}>
          Hello again, {profile.name.split(' ')[0]}!
        </h1>

        {/* Iconic Mochy ID CARD (matches app-profile.webp!) */}
        <div
          style={{
            position: 'relative',
            borderRadius: 28,
            background: '#27272b',
            border: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            overflow: 'hidden',
            marginBottom: 18,
            minHeight: 196,
          }}
        >
          <div style={{ flex: 1, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 12.5, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,0.7)', letterSpacing: '0.04em' }}>
              PROFILE {profile.handle}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
              <input ref={avatarInput} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
              <button
                type="button"
                className="press"
                onClick={() => avatarInput.current?.click()}
                title="Change avatar"
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  background: '#48484f',
                  overflow: 'hidden',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 34,
                  fontWeight: 800,
                  color: 'rgba(255,255,255,0.75)',
                  border: '2px solid rgba(255,255,255,0.12)',
                }}
              >
                {profile.avatarDataUrl ? (
                  <img src={profile.avatarDataUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  profile.name[0]?.toUpperCase() || 'M'
                )}
              </button>

              <div>
                <div style={{ fontSize: 11.5, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,0.58)' }}>
                  ID CARD OF
                </div>
                {editingName ? (
                  <input
                    autoFocus
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={() => {
                      updateProfile({ name: nameDraft.trim() || 'Stellar Listener' });
                      setEditingName(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        updateProfile({ name: nameDraft.trim() || 'Stellar Listener' });
                        setEditingName(false);
                      }
                    }}
                    style={{
                      background: 'rgba(0,0,0,0.35)',
                      border: '1px solid rgba(255,255,255,0.25)',
                      borderRadius: 10,
                      padding: '4px 10px',
                      fontSize: 22,
                      fontWeight: 800,
                      marginTop: 4,
                      outline: 'none',
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(profile.name);
                      setEditingName(true);
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 26, fontWeight: 800, marginTop: 2 }}
                  >
                    <span>{profile.name}</span>
                    <Pencil size={15} color="rgba(255,255,255,0.55)" />
                  </button>
                )}
                <div style={{ fontSize: 12.5, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,0.58)', marginTop: 4 }}>
                  joined at {profile.joinedAt}
                </div>
              </div>
            </div>
          </div>

          {/* Vertical Card Strip */}
          <div
            style={{
              width: 40,
              background: '#161619',
              borderLeft: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              placeItems: 'center',
              writingMode: 'vertical-rl',
              fontFamily: 'var(--mono)',
              fontSize: 12,
              letterSpacing: '0.14em',
              color: 'rgba(255,255,255,0.72)',
              padding: '10px 0',
            }}
          >
            CARD · {profile.name.slice(0, 12)}'s CARD
          </div>
        </div>

        {/* Total Listening Time card (matches app-profile.webp) */}
        <button
          type="button"
          className="mochy-card press"
          onClick={() => setRoute('stats')}
          style={{ width: '100%', textAlign: 'left', marginBottom: 14 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ fontSize: 48, fontWeight: 900, letterSpacing: '-0.04em' }}>{h}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--soft)' }}>h</span>
              <span style={{ width: 1, height: 34, background: 'var(--line-strong)', margin: '0 8px' }} />
              <span style={{ fontSize: 48, fontWeight: 900, letterSpacing: '-0.04em' }}>{m}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--soft)' }}>m</span>
            </div>
            <div style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 15, color: 'var(--soft)' }}>
              Total Listening<br />time
            </div>
          </div>
          <div style={{ height: 1, background: 'var(--line)', margin: '18px 0 12px' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14.5, fontWeight: 600, color: 'var(--soft)' }}>
            View Stats <ChevronRight size={16} />
          </div>
        </button>

        {/* Version & About App card */}
        <div className="mochy-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ fontSize: 13.5, color: 'var(--soft)', marginBottom: 4 }}>Version & about app</div>
            <div style={{ fontSize: 38, fontWeight: 900, letterSpacing: '-0.04em' }}>10.4.0</div>
          </div>
          <button type="button" className="btn-pill-soft press" onClick={() => setRoute('about')}>
            About app
          </button>
        </div>
      </div>
    </div>
  );
};
