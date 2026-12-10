import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18nReady } from './i18n';
import App from './App';
import LanguageRoot from './LanguageRoot';
import { applyTheme, watchSystemTheme } from './lib/theme';
import { AuthProvider } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import { Toaster, friendlyError, toast } from './components/ui/toast';
import ReceiptHost from './pages/receipts/ReceiptHost';
import './index.css';

// Every mutation (save / delete / mark paid) gets feedback automatically:
// - success: shows `meta.successMessage` if the mutation sets one
// - error: always shows a friendly error toast
declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { successMessage?: string; errorMessage?: string };
  }
}

applyTheme();
watchSystemTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  mutationCache: new MutationCache({
    onSuccess: (_data, _vars, _ctx, mutation) => {
      // Database triggers add a History entry for most saves (migration 0006).
      queryClient.invalidateQueries({ queryKey: ['activity'] });
      queryClient.invalidateQueries({ queryKey: ['activity-full'] });
      const msg = mutation.meta?.successMessage;
      if (msg) toast.success(msg);
    },
    onError: (error, _vars, _ctx, mutation) => {
      toast.error(mutation.meta?.errorMessage ?? friendlyError(error));
    },
  }),
});

i18nReady.finally(() =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <ConfirmProvider>
              <LanguageRoot>
                <App />
              </LanguageRoot>
              <Toaster />
              <ReceiptHost />
            </ConfirmProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
  )
);
