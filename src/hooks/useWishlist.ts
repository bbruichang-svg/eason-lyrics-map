'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';

const WISHLIST_KEY = 'eason_map_wishlist';

// ============================================================
// Guest mode (no logged-in user): localStorage module store.
// Same external-store pattern as before so every useWishlist()
// caller shares ONE source of truth across tabs (storage events).
// ============================================================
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

// Cross-tab sync: another tab wrote to localStorage (guest mode only).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === WISHLIST_KEY) {
      cache = null; // force re-read on next getSnapshot
      emit();
    }
  });
}

// ============================================================
// Cloud mode helpers (logged-in user).
// place_id is the songs_places UUID (FK); the public API exposes slugs, so
// we resolve slug<->UUID the same way useCheckins does.
// ============================================================
async function resolvePlaceId(slug: string): Promise<string | null> {
  const key = slug.includes('%') ? decodeURIComponent(slug) : slug;
  const { data } = await supabase.from('songs_places').select('id').eq('slug', key).maybeSingle();
  return data?.id ?? null;
}

// Track which user we've already migrated local wishlist for, so a returning
// user doesn't re-push (already-merged) local items every load. Module-level
// (not state) - migration is a one-shot side effect, not render data.
let migratedForUserId: string | null = null;

/**
 * Auth-aware wishlist. Guests use the localStorage module store; logged-in
 * users use Supabase (table `wishlist`, place_id FK, owner-only RLS). On the
 * first authenticated load, any local (guest) wishlist slugs are pushed to
 * the cloud, then the cloud becomes authoritative and localStorage is
 * cleared. The public API { wishlist, toggle, isWished } is unchanged so the
 * ~6 call sites don't change.
 *
 * Requires the `wishlist` table + RLS (see supabase/schema.sql). If the table
 * isn't created yet, authed reads fail gracefully (empty) and toggles throw;
 * guest mode is unaffected.
 */
export function useWishlist() {
  const { user } = useAuth();

  // Authed mode uses React state (like useCheckins); guest mode uses the
  // shared localStorage external store. Switching sources on login/logout is
  // handled by the effect below.
  const [cloudWishlist, setCloudWishlist] = useState<string[]>([]);
  const guestWishlist = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (!user) {
      // Logged out: reset cloud state (guest store takes over via guestWishlist).
      // setTimeout avoids a synchronous setState in the effect body (cascading
      // render lint), matching useCheckins' pattern.
      const timer = setTimeout(() => setCloudWishlist([]), 0);
      return () => clearTimeout(timer);
    }

    let cancelled = false;
    const load = async () => {
      // 1. Migrate local wishlist into the cloud once per user. Read directly
      //    from localStorage (not getSnapshot - we want the raw current set).
      if (migratedForUserId !== user.id) {
        migratedForUserId = user.id;
        const local = readFromStorage();
        if (local.length > 0) {
          // Resolve each slug to a place_id; skip slugs not in songs_places.
          const resolved: string[] = [];
          for (const slug of local) {
            const id = await resolvePlaceId(slug);
            if (id) resolved.push(id);
            else console.warn('[wishlist] migrate: slug not in DB, skipping:', slug);
          }
          if (resolved.length > 0) {
            // onConflict ignore: a slug already wished in cloud stays unique.
            const { error: upsertError } = await supabase
              .from('wishlist')
              .upsert(resolved.map((place_id) => ({ user_id: user.id, place_id })), { onConflict: 'user_id,place_id', ignoreDuplicates: true });
            if (upsertError) {
              // Don't clear local — preserve the guest wishlist so the next
              // login can retry the migration. Without this guard the local
              // data would be lost with no recovery path.
              console.warn('[wishlist] migrate upsert failed, keeping local wishlist:', upsertError.message);
            } else {
              // Cloud is now authoritative - clear the guest store so a re-login
              // doesn't re-push stale local items.
              persist([]);
            }
          } else {
            // No resolvable slugs, but local had items (all skipped). Still
            // clear to avoid re-trying unresolvable slugs every login.
            persist([]);
          }
        }
      }

      // 2. Load the authoritative cloud wishlist (slugs via join to songs_places).
      const { data, error } = await supabase
        .from('wishlist')
        .select('id, place_id, songs_places(slug)')
        .eq('user_id', user.id);
      if (cancelled) return;
      if (error) {
        console.error('[wishlist] load failed:', error.message);
        setCloudWishlist([]);
        return;
      }
      setCloudWishlist(
        (data ?? [])
          .map((w) => (w.songs_places as { slug?: string } | null)?.slug ?? '')
          .filter(Boolean),
      );
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const wishlist = user ? cloudWishlist : guestWishlist;

  const toggle = useCallback(
    async (id: string) => {
      // Guest: write localStorage.
      if (!user) {
        const current = getSnapshot();
        const next = current.includes(id)
          ? current.filter((i) => i !== id)
          : [...current, id];
        persist(next);
        return;
      }
      // Authed: resolve slug -> place_id, then insert/delete on the cloud.
      const placeId = await resolvePlaceId(id);
      if (!placeId) throw new Error('该地点尚未同步到数据库');

      const exists = cloudWishlist.includes(id);
      // Optimistic update: reflect immediately, roll back on failure.
      setCloudWishlist(exists ? cloudWishlist.filter((s) => s !== id) : [...cloudWishlist, id]);
      try {
        if (exists) {
          const { error } = await supabase.from('wishlist').delete().eq('user_id', user.id).eq('place_id', placeId);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('wishlist')
            .insert({ user_id: user.id, place_id: placeId });
          // UNIQUE(user_id, place_id) conflict (race with another tab) is fine.
          if (error && error.code !== '23505') throw error;
        }
      } catch (e) {
        // Roll back to the cloud state we last knew.
        setCloudWishlist(cloudWishlist);
        throw e;
      }
    },
    [user, cloudWishlist],
  );

  const isWished = useCallback((id: string) => wishlist.includes(id), [wishlist]);

  return { wishlist, toggle, isWished };
}
