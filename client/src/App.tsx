import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Landing from './pages/Landing';
import CharacterStudio from './pages/CharacterStudio';
import WorldMap from './pages/WorldMap';
import Controller from './pages/Controller';
import Admin from './pages/Admin';
import { LoadingScreen } from './components/ui';
import { LandscapeGate } from './components/LandscapeGate';
import { useGame } from './context/GameContext';

const GameWorld = lazy(() => import('./pages/GameWorld'));

function RequirePlayer({ children }: { children: React.ReactNode }) {
  const { player, loading } = useGame();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!player) {
    if (location.pathname === '/play') {
      sessionStorage.setItem('nexora_pending_invite', `${location.pathname}${location.search}`);
    }
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AnimatedPage({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
      {children}
    </motion.div>
  );
}

export default function App() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<AnimatedPage><Landing /></AnimatedPage>} />
        <Route path="/studio" element={<RequirePlayer><AnimatedPage><CharacterStudio /></AnimatedPage></RequirePlayer>} />
        <Route
          path="/map"
          element={
            <RequirePlayer>
              <LandscapeGate />
              <AnimatedPage><WorldMap /></AnimatedPage>
            </RequirePlayer>
          }
        />
        <Route
          path="/play"
          element={
            <RequirePlayer>
              <LandscapeGate />
              <Suspense fallback={<LoadingScreen label="Memuat pulau…" />}>
                <GameWorld />
              </Suspense>
            </RequirePlayer>
          }
        />
        <Route path="/controller" element={<Controller />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}