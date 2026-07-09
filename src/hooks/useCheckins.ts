'use client';

import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';

export interface Checkin {
  id: string;
  locationId: string;
  content: string | null;
  photos: string[];
  createdAt: string;
  checkType: 'real' | 'virtual';
}

export function useCheckins() {
  const { user } = useAuth();
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      // 没有用户时直接重置，通过 setTimeout 避免同步 setState 警告
      const timer = setTimeout(() => {
        setCheckins([]);
        setLoading(false);
        setError(null);
      }, 0);
      return () => clearTimeout(timer);
    }

    const load = async () => {
      setLoading(true);
      setError(null);
      // checkins.place_id is a songs_places UUID; join to recover the slug so
      // hasCheckedIn(locationId) can be compared against LOCATIONS slugs.
      const { data, error: queryError } = await supabase
        .from('checkins')
        .select('id, place_id, check_note, check_photos, created_at, check_type, songs_places(slug)')
        .eq('user_id', user.id);

      if (queryError) {
        console.error('[useCheckins] load failed:', queryError.message);
        setError('加载足迹失败，请刷新重试');
      } else if (data) {
        setCheckins(
          data.map((c) => ({
            id: c.id,
            locationId: (c.songs_places as { slug?: string } | null)?.slug ?? c.place_id,
            content: c.check_note,
            photos: c.check_photos ?? [],
            createdAt: c.created_at,
            checkType: c.check_type,
          }))
        );
      }
      setLoading(false);
    };

    load();
  }, [user]);

  const hasCheckedIn = useCallback(
    (locationId: string) => checkins.some((c) => c.locationId === locationId),
    [checkins]
  );

  const addCheckin = useCallback(
    async (locationId: string, content: string, photos: string[], checkType: 'real' | 'virtual' = 'virtual') => {
      if (!user) throw new Error('Not logged in');

      // locationId is a LOCATIONS slug; resolve to songs_places UUID (FK target).
      // Decode in case a URL-encoded slug is passed through.
      const slug = locationId.includes('%') ? decodeURIComponent(locationId) : locationId;
      const { data: place } = await supabase
        .from('songs_places')
        .select('id')
        .eq('slug', slug)
        .single();
      if (!place) throw new Error('该地点尚未同步到数据库');

      const { data, error } = await supabase
        .from('checkins')
        .insert({
          user_id: user.id,
          place_id: place.id,
          check_type: checkType,
          check_note: content || null,
          check_photos: photos.length > 0 ? photos : null,
        })
        .select()
        .single();

      if (error) throw error;

      const newCheckin: Checkin = {
        id: data.id,
        locationId,
        content: data.check_note,
        photos: data.check_photos ?? [],
        createdAt: data.created_at,
        checkType: data.check_type,
      };

      setCheckins((prev) => [...prev, newCheckin]);
      return newCheckin;
    },
    [user]
  );

  const getCheckinsByLocation = useCallback(
    (locationId: string) => checkins.filter((c) => c.locationId === locationId),
    [checkins]
  );

  return { checkins, loading, error, hasCheckedIn, addCheckin, getCheckinsByLocation };
}