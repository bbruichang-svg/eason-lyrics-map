'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';

export interface MyComment {
  id: string;
  placeId: string;
  placeSlug: string;
  cityName: string;
  content: string;
  createdAt: string;
  /** there are comments by other users on this place newer than this comment */
  hasNewReply: boolean;
}

// "My comments" for the profile: the user's own comments (with place slug/city
// resolved via the songs_places join), plus a "new reply" flag per comment.
//
// "New reply" = any comment by ANOTHER user on the same place posted AFTER
// this comment. comments has no parent_id / @mention, so this is a per-place
// "has activity since your last word" signal, not a true reply. Good enough
// to nudge the user back to places that moved on without them.
//
// Two queries (not an RPC): the user's comments joined to songs_places, then
// the latest other-comment per place, compared client-side. Both RLS-visible
// (comments is select_all), so this works with the anon/authenticated keys.
export function useMyComments() {
  const { user } = useAuth();
  const [comments, setComments] = useState<MyComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      const timer = setTimeout(() => {
        setComments([]);
        setLoading(false);
        setError(null);
      }, 0);
      return () => clearTimeout(timer);
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);

      // 1. The user's comments, newest first, joined to songs_places for slug+city.
      const { data: mine, error: mineErr } = await supabase
        .from('comments')
        .select('id, place_id, comment_content, created_at, songs_places(slug, city_name)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (cancelled) return;
      if (mineErr) {
        console.error('[useMyComments] load failed:', mineErr.message);
        setError('加载评论失败，请刷新重试');
        setLoading(false);
        return;
      }
      if (!mine || mine.length === 0) {
        setComments([]);
        setLoading(false);
        return;
      }

      // 2. For each place the user commented on, the latest comment by someone
      //    else, so we can flag "new replies since you". One grouped query.
      const placeIds = [...new Set(mine.map((c) => c.place_id))];
      const { data: others } = await supabase
        .from('comments')
        .select('place_id, created_at')
        .in('place_id', placeIds)
        .neq('user_id', user.id);

      if (cancelled) return;
      // latest other-comment time per place.
      const latestOtherByPlace = new Map<string, string>();
      for (const o of others ?? []) {
        const cur = latestOtherByPlace.get(o.place_id);
        if (!cur || o.created_at > cur) latestOtherByPlace.set(o.place_id, o.created_at);
      }
      // the user's own latest comment per place (a place has "new replies" if
      // someone else posted after the user's most recent comment there).
      const latestMineByPlace = new Map<string, string>();
      for (const c of mine) {
        const cur = latestMineByPlace.get(c.place_id);
        if (!cur || c.created_at > cur) latestMineByPlace.set(c.place_id, c.created_at);
      }

      // Per-place read timestamps written by /place/[id] when the user visits.
      // A reply only counts as "new" if it landed AFTER the user's last visit.
      // Best-effort: if localStorage is unavailable (private mode), treat all
      // unseen replies as new (prior behavior).
      const readAtMsByPlace = new Map<string, number>();
      try {
        for (const pid of placeIds) {
          const v = Number(localStorage.getItem(`eason:comment-read:${user.id}:${pid}`) ?? 0);
          if (v > 0) readAtMsByPlace.set(pid, v);
        }
      } catch {
        // ignore — localStorage may throw in private mode / sandboxed iframes
      }

      setComments(
        mine.map((c) => {
          const place = c.songs_places as { slug?: string; city_name?: string } | null;
          const myLatest = latestMineByPlace.get(c.place_id) ?? c.created_at;
          const otherLatest = latestOtherByPlace.get(c.place_id);
          const readAtMs = readAtMsByPlace.get(c.place_id) ?? 0;
          const isNewSinceMyLast = !!otherLatest && otherLatest > myLatest;
          const isNewSinceRead = !readAtMs || Date.parse(otherLatest ?? '') > readAtMs;
          return {
            id: c.id,
            placeId: c.place_id,
            placeSlug: place?.slug ?? '',
            cityName: place?.city_name ?? '',
            content: c.comment_content,
            createdAt: c.created_at,
            hasNewReply: isNewSinceMyLast && isNewSinceRead,
          };
        }),
      );
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const newReplyCount = comments.filter((c) => c.hasNewReply).length;

  return { comments, loading, error, newReplyCount };
}
