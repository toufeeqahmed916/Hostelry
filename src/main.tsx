import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { persistOptions, queryClient } from './lib/queryClient';
import { registerServiceWorker } from './pwa';
import OfflineBanner from './components/OfflineBanner';
import { i18nReady } from './i18n';
import App from './App';
import LanguageRoot from './LanguageRoot';
import { applyTheme, watchSystemTheme } from './lib/theme';
import { AuthProvider } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import { Toaster } from './components/ui/toast';
import ReceiptHost from './pages/receipts/ReceiptHost';
import { BrandProvider } from './contexts/BrandContext';
import './hooks/useInstallPrompt'; // catch the install prompt as early as possible
import './index.css';

applyTheme();
watchSystemTheme();
registerServiceWorker();

i18nReady.finally(() =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <BrowserRouter>
          <AuthProvider>
            <BrandProvider>
            <ConfirmProvider>
              <LanguageRoot>
                <App />
              </LanguageRoot>
              <Toaster />
              <ReceiptHost />
              <OfflineBanner />
            </ConfirmProvider>
            </BrandProvider>
          </AuthProvider>
        </BrowserRouter>
      </PersistQueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
  )
);
