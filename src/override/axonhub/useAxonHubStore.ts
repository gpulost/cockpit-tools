import { create } from 'zustand';
import { refreshAxonHub, type AxonHubRefreshResult } from './axonhubService';

export const AXONHUB_AUTO_REFRESH_MS = 5 * 60 * 1000;

interface AxonHubStoreState {
  result: AxonHubRefreshResult | null;
  loading: boolean;
  error: string;
  lastFetchedAt: number;
  refresh: () => Promise<void>;
  /** Refresh only when data is missing or older than `maxAgeMs`. */
  ensureFresh: (maxAgeMs?: number) => Promise<void>;
}

let inFlight: Promise<void> | null = null;

export const useAxonHubStore = create<AxonHubStoreState>((set, get) => ({
  result: null,
  loading: false,
  error: '',
  lastFetchedAt: 0,

  refresh: () => {
    if (inFlight) return inFlight;
    set({ loading: true, error: '' });
    inFlight = refreshAxonHub()
      .then((result) => set({ result, loading: false, lastFetchedAt: Date.now() }))
      .catch((reason) => set({ loading: false, error: String(reason) }))
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  },

  ensureFresh: (maxAgeMs = AXONHUB_AUTO_REFRESH_MS) => {
    const { result, lastFetchedAt } = get();
    if (result && Date.now() - lastFetchedAt < maxAgeMs) return Promise.resolve();
    return get().refresh();
  },
}));
