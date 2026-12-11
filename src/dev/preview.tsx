// Dev preview of the signed-in app with sample data and no network.
// Open http://localhost:5173/preview-ui.html#/students (any app path after #).
// Not part of the production build (only index.html is built).
import './offline';
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { i18nReady } from '../i18n';
import App from '../App';
import LanguageRoot from '../LanguageRoot';
import { applyTheme } from '../lib/theme';
import { AuthContext, type AuthContextValue } from '../contexts/AuthContext';
import { ConfirmProvider } from '../components/ui/ConfirmDialog';
import { Toaster } from '../components/ui/toast';
import ReceiptHost from '../pages/receipts/ReceiptHost';
import { BrandProvider } from '../contexts/BrandContext';
import { hostel, hostel2, seed } from './previewData';
import { todayISO } from '../domain/validation';
import '../index.css';

applyTheme();
// The daily rent-row check would empty the sample data (network is blocked), so mark it done.
localStorage.setItem(`hostelry_rent_checked_${hostel.id}`, todayISO());
const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } } });
seed(qc);

const auth: AuthContextValue = {
  session: { user: { id: hostel.id, email: 'owner@example.com', user_metadata: {} } } as unknown as Session,
  hostel,
  account: hostel,
  hostels: [hostel, hostel2],
  switchHostel: () => undefined,
  onboarded: true,
  isAdmin: true,
  loading: false,
  refreshHostel: async () => undefined,
  signOut: async () => undefined,
  resetPassword: async () => ({ error: null }),
};

// Keep the address bar's #path in step with the app, so a reload stays on the page.
function HashSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (location.hash.slice(1) !== pathname) history.replaceState(null, '', `#${pathname}`);
  }, [pathname]);
  return null;
}

function Root() {
  const [path, setPath] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const on = () => setPath(location.hash.slice(1) || '/');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return (
    <MemoryRouter key={path} initialEntries={[path]}>
      <HashSync />
      <AuthContext.Provider value={auth}>
        <BrandProvider>
          <ConfirmProvider>
            <LanguageRoot>
              <App />
            </LanguageRoot>
            <Toaster />
            <ReceiptHost />
          </ConfirmProvider>
        </BrandProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

i18nReady.finally(() =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <QueryClientProvider client={qc}>
        <Root />
      </QueryClientProvider>
    </React.StrictMode>
  )
);
