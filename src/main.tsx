import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { registerServiceWorker } from './push';
import { BrowserRouter, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Floating, Footer } from './components/Layout';
import Home from './pages/Home';
import Menu from './pages/Menu';
import MenuCategory from './pages/MenuCategory';
import MenuScreen from './pages/MenuScreen';
import MenuBoard from './pages/MenuBoard';
import WeeklyAdPage from './pages/WeeklyAdPage';
import Shops from './pages/Shops';
import Franchise from './pages/Franchise';
import Chrono from './pages/Chrono';
import ChronoScreen from './pages/ChronoScreen';
import { FRANCHISE_ENABLED, SUBSCRIPTION_ENABLED } from './config';
import Subscribe from './pages/Subscribe';
import MyCard from './pages/MyCard';
import LoyaltyPage from './pages/LoyaltyPage';
import Barista from './pages/Barista';
import Poster, { ChronoPoster, LoyaltyPoster } from './pages/Poster';
import Juice from './pages/Juice';
import QrSheet from './pages/QrSheet';
import LinksPage from './pages/LinksPage';
import './styles.css';

/** Pied de page et boutons flottants, sauf sur l'écran géant du défi (TV en plein écran). */
function SiteChrome({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // Écrans TV (défi, menu) : plein écran, sans pied de page ni boutons flottants
  return pathname.startsWith('/defi/ecran') || pathname.startsWith('/menu/ecran') || pathname.startsWith('/menu/tableau') || pathname.startsWith('/promo') ? null : <>{children}</>;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollTop />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/menu/ecran" element={<MenuScreen />} />
          <Route path="/menu/tableau" element={<MenuBoard />} />
          <Route path="/promo" element={<WeeklyAdPage />} />
          <Route path="/menu/:slug" element={<MenuCategory />} />
          <Route path="/nos-cafes" element={<Shops />} />
          {FRANCHISE_ENABLED && <Route path="/franchise" element={<Franchise />} />}
          {/* Abonnements masqués : les anciens liens et QR « abonnement » mènent à la carte de fidélité */}
          <Route path="/abonnement" element={SUBSCRIPTION_ENABLED ? <Subscribe /> : <Navigate to="/fidelite" replace />} />
          <Route path="/ma-carte" element={<MyCard />} />
          <Route path="/fidelite" element={<LoyaltyPage />} />
          <Route path="/barista" element={<Barista />} />
          <Route path="/affiche" element={SUBSCRIPTION_ENABLED ? <Poster /> : <Navigate to="/affiche/fidelite" replace />} />
          <Route path="/affiche/defi" element={<ChronoPoster />} />
          <Route path="/affiche/fidelite" element={<LoyaltyPoster />} />
          <Route path="/qr" element={<QrSheet />} />
          <Route path="/liens" element={<LinksPage />} />
          <Route path="/smoothie" element={<Juice />} />
          {/* Ancienne adresse (jus) : liens et QR déjà partagés */}
          <Route path="/jus" element={<Navigate to="/smoothie" replace />} />
          <Route path="/defi" element={<Chrono />} />
          <Route path="/defi/ecran" element={<ChronoScreen />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <SiteChrome>
        <Footer />
        <Floating />
      </SiteChrome>
    </BrowserRouter>
  </StrictMode>,
);
