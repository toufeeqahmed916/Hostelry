import { MutationCache, QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { removeOldestQuery } from '@tanstack/react-query-persist-client';
import { friendlyError, toast } from '../components/ui/toast';

// One data cache for the whole app.
//
// Weak signal / load-shedding:
//  * The last data seen (rooms, tenants, rent...) is kept on the phone, so
//    pages open with no internet. Cleared on sign out.
//  * A save made with no internet waits and is sent by itself when the
//    internet comes back (React Query pauses it; see OfflineBanner).

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { successMessage?: string; errorMessage?: string };
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false, gcTime: 24 * 60 * 60 * 1000 },
  },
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

const CACHE_KEY = 'hostelry_offline_cache';

// Only lists the owner needs offline. Picture links, receipts and anything
// public are never kept.
const KEEP = new Set(['rooms', 'students', 'payments-all', 'guests', 'staff', 'expenses', 'deposits', 'owner-profile', 'collection-settings', 'my-hostels']);

export const persister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: CACHE_KEY,
  throttleTime: 2000,
  retry: removeOldestQuery, // phone storage full: drop the oldest list first
});

export const persistOptions = {
  persister,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  buster: 'v1',
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { queryKey: readonly unknown[]; state: { status: string } }) =>
      q.state.status === 'success' && KEEP.has(String(q.queryKey[0])),
  },
};

// Sign out: nothing of this account stays on the phone.
export const clearOfflineData = () => {
  queryClient.clear();
  try { localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('hostelry_draft:')).forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
};
