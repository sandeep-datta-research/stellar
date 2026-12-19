import React from 'react';
import { MochyProvider, useMochy } from './store/MochyContext';
import { BottomDock } from './components/BottomDock';
import { PlayerOverlay } from './components/PlayerOverlay';
import { QueueDrawer } from './components/QueueDrawer';
import { HomeScreen } from './screens/HomeScreen';
import { SearchScreen } from './screens/SearchScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AudioLabScreen } from './screens/AudioLabScreen';
import { CustomizeScreen } from './screens/CustomizeScreen';
import { StylesScreen } from './screens/StylesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StatsScreen } from './screens/StatsScreen';
import { AboutScreen } from './screens/AboutScreen';
import { DownloadScreen } from './screens/DownloadScreen';

const Shell: React.FC = () => {
  const { route, toast } = useMochy();

  return (
    <div className="app-shell">
      <main className="app-viewport">
        {route === 'home' && <HomeScreen />}
        {route === 'search' && <SearchScreen />}
        {route === 'library' && <LibraryScreen />}
        {route === 'settings' && <SettingsScreen />}
        {route === 'audiolab' && <AudioLabScreen />}
        {route === 'customize' && <CustomizeScreen />}
        {route === 'styles' && <StylesScreen />}
        {route === 'profile' && <ProfileScreen />}
        {route === 'stats' && <StatsScreen />}
        {route === 'download' && <DownloadScreen />}
        {route === 'about' && <AboutScreen />}
      </main>

      <BottomDock />
      <PlayerOverlay />
      <QueueDrawer />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

export const App: React.FC = () => (
  <MochyProvider>
    <Shell />
  </MochyProvider>
);

export default App;
