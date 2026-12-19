import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, Download, Laptop, Share, Smartphone } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { DOWNLOAD_CONFIG } from '../config/downloads';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const DownloadScreen: React.FC = () => {
  const { setRoute, showToast } = useMochy();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia('(display-mode: standalone)').matches
  );

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isAndroid = /Android/i.test(navigator.userAgent);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      showToast('Stellar installed on your device!');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setDeferredPrompt(null);
      return;
    }
    if (isIOS) {
      showToast('In Safari, tap Share → Add to Home Screen.');
    } else if (isAndroid) {
      showToast('In Chrome, tap ⋮ (menu) → Install app.');
    } else {
      showToast('In Chrome or Edge, click the install icon in the address bar.');
    }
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 24, flexWrap: 'wrap' }}>
          <img
            src="/icon-192.png"
            alt="Stellar App Icon"
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              boxShadow: '0 18px 44px rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          />
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>Get Stellar</h1>
            <div style={{ color: 'var(--soft)', fontSize: 14.5, fontWeight: 600, marginTop: 4 }}>
              Version {DOWNLOAD_CONFIG.version} · Built by Sandeep · Free forever
            </div>
          </div>
        </div>

        {/* Mobile App (Android / iOS) — Direct install right from the website */}
        <div className="mochy-card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div className="settings-row-icon" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <Smartphone size={22} />
            </div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.025em' }}>
                Mobile App (Android & iPhone)
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--soft)' }}>
                Installs straight from this website — full-screen app, home icon, offline shell & lock-screen controls.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            {installed ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '11px 20px',
                  borderRadius: 999,
                  background: 'rgba(48,209,88,0.18)',
                  color: '#30d158',
                  fontWeight: 700,
                  fontSize: 14,
                }}
              >
                <CheckCircle2 size={17} /> Already installed on this device
              </div>
            ) : (
              <button type="button" className="btn-pill press" onClick={handleInstall}>
                <Download size={16} />
                {deferredPrompt ? 'Install Stellar Mobile App' : 'Install on This Device'}
              </button>
            )}

            {DOWNLOAD_CONFIG.androidApkUrl && (
              <a
                href={DOWNLOAD_CONFIG.androidApkUrl}
                className="btn-pill-soft press"
                target="_blank"
                rel="noreferrer"
              >
                <Download size={15} /> Download APK
              </a>
            )}
          </div>

          <div
            style={{
              marginTop: 18,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            <div style={{ padding: 14, borderRadius: 18, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>Android (Chrome / Edge)</div>
              <div style={{ fontSize: 12.5, color: 'var(--soft)', lineHeight: 1.55 }}>
                Tap <b>Install on This Device</b> above, or open browser menu <b>⋮ → Install app</b> to add Stellar right to your app drawer.
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 18, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--line)' }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Share size={13} /> iPhone & iPad (Safari)
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--soft)', lineHeight: 1.55 }}>
                Tap the <b>Share</b> icon at the bottom of Safari → <b>Add to Home Screen</b> → <b>Add</b>.
              </div>
            </div>
          </div>
        </div>

        {/* Desktop App (Windows .exe) */}
        <div className="mochy-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div className="settings-row-icon" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <Laptop size={22} />
            </div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.025em' }}>
                Desktop App (Windows / Mac / Linux)
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--soft)' }}>
                Install directly from Chrome/Edge or grab the standalone Windows .exe.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn-pill press" onClick={handleInstall}>
              <Download size={16} /> Install Desktop Web App
            </button>

            {DOWNLOAD_CONFIG.windowsInstallerUrl ? (
              <a
                href={DOWNLOAD_CONFIG.windowsInstallerUrl}
                className="btn-pill-soft press"
                target="_blank"
                rel="noreferrer"
              >
                <Download size={15} /> Windows Installer (.exe)
              </a>
            ) : (
              <button
                type="button"
                className="btn-pill-soft press"
                onClick={() =>
                  showToast('Upload Stellar Setup 10.4.0.exe to GitHub Releases and set its URL in src/config/downloads.ts.')
                }
              >
                <Download size={15} /> Windows Installer (.exe)
              </button>
            )}

            {DOWNLOAD_CONFIG.windowsPortableUrl && (
              <a
                href={DOWNLOAD_CONFIG.windowsPortableUrl}
                className="btn-pill-soft press"
                target="_blank"
                rel="noreferrer"
              >
                <Download size={15} /> Windows Portable (.exe)
              </a>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'center', color: 'var(--faint)', fontSize: 12.5, fontWeight: 600, marginTop: 26 }}>
          Built by Sandeep
        </div>
      </div>
    </div>
  );
};
