'use client';

import { useCallback, useSyncExternalStore } from 'react';

const WISHLIST_KEY = 'eason_map_wishlist';

// Module-level store so every useWishlist() caller shares ONE source of
// truth. Previously each caller held its own useState, so the homepage globe
// and the profile wishlist tab never stayed in sync - toggling on the globe
// didn't update the profile list and vice versa.
//
// useSyncExternalStore also keeps SSR safe: getServerSnapshot returns [] so
// the server render matches, and React reconciles to the real client value
// after hydration without a mismatch warning (the classic localStorage trap).

const EMPTY: string[] = [];
let cache: string[] | null = null;
const listeners = new Set<() => void>();

function readFromStorage(): string[] {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const stored = localStorage.getItem(WISHLIST_KEY);
    return stored ? (JSON.parse(stored) as string[]) : EMPTY;
  } catch {
    return EMPTY;
  }
}

// getSnapshot must return a referentially stable array when nothing changed,
// otherwise useSyncExternalStore re-renders forever. Cache invalidates only
// on a write (persist) or a cross-tab storage event.
function getSnapshot(): string[] {
  if (cache === null) cache = readFromStorage();
  return cache;
}

function getServerSnapshot(): string[] {
  return EMPTY;
}

function emit() {
  for (const listener of listeners) listener();
}

function persist(next: string[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  } catch {
    /* quota exceeded / disabled storage - keep in-memory cache only */
  }
  cache = next;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Cross-tab sync: another tab wrote to localStorage.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === WISHLIST_KEY) {
      cache = null; // force re-read on next getSnapshot
      emit();
    }
  });
}

export function useWishlist() {
  const wishlist = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback((id: string) => {
    const current = getSnapshot();
    const next = current.includes(id)
      ? current.filter((i) => i !== id)
      : [...current, id];
    persist(next);
  }, []);

  const isWished = useCallback(
    (id: string) => wishlist.includes(id),
    [wishlist],
  );

  return { wishlist, toggle, isWished };
}
