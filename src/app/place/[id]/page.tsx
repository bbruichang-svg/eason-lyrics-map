'use client';

import { useEffect, useState, use, useCallback } from 'react';
import Link from 'next/link';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import type { SongPlace, Comment, Profile } from '@/types/database';
import { COMMENTS_PAGE_SIZE } from '@/utils/constants';
import { decodeRouteParam } from '@/lib/utils';
import { ArrowLeft, Send, Trash2, MessageCircle, AlertCircle, MapPin } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import StateMessage from '@/components/StateMessage';

interface CommentWithProfile extends Comment {
  profiles: Pick<Profile, 'nickname' | 'avatar_url'> | null;
}

function PlaceDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const slug = decodeRouteParam(id);
  const { user } = useAuth();
  const [place, setPlace] = useState<SongPlace | null>(null);
  const [comments, setComments] = useState<CommentWithProfile[]>([]);
  const [checkinCount, setCheckinCount] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const typeLabels: Record<string, { label: string; color: string }> = {
    lyric: { label: '歌词地标', color: '#5b8fa8' },
    mv: { label: 'MV取景地', color: '#b5788e' },
    concert: { label: '演唱会地标', color: 'var(--concert-color)' },
    eason_local: { label: '艺人专属地标', color: '#c4a86a' },
  };

  const loadComments = useCallback(async (placeId: string, pageNum: number) => {
    const from = pageNum * COMMENTS_PAGE_SIZE;
    const to = from + COMMENTS_PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from('comments')
      .select(`
        *,
        profiles:user_id (nickname, avatar_url)
      `)
      .eq('place_id', placeId)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      console.warn('[place] loadComments failed:', error.message);
      return;
    }
    if (data) {
      const typedData = data as unknown as CommentWithProfile[];
      if (pageNum === 0) setComments(typedData);
      else setComments((prev) => [...prev, ...typedData]);
      setHasMore(typedData.length === COMMENTS_PAGE_SIZE);
      setPage(pageNum);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setLoadError(false);

      // Route param `id` is a slug; songs_places.id is a UUID used as the
      // FK target for checkins/comments, so resolve slug → row first.
      const { data: placeData, error: placeErr } = await supabase
        .from('songs_places')
        .select('id, slug, city_name, country_area, song_title, album_name, lyric_text, place_type, place_story')
        .eq('slug', slug)
        .single();

      // PGRST116 = no rows matched (slug not in DB) → treat as "点位不存在".
      // Any other error is a real load failure → show error UI instead.
      if (placeErr && placeErr.code !== 'PGRST116') {
        console.error('[place] load failed:', placeErr.message);
        setLoadError(true);
        setLoading(false);
        return;
      }

      setPlace(placeData);

      if (placeData) {
        const { count, error: countErr } = await supabase
          .from('checkins')
          .select('*', { count: 'exact', head: true })
          .eq('place_id', placeData.id);

        if (countErr) console.warn('[place] checkin count failed:', countErr.message);
        setCheckinCount(count ?? 0);

        loadComments(placeData.id, 0);
      }

      setLoading(false);
    };

    load();
  }, [slug, loadComments]);

  const handleSubmit = async () => {
    if (!user || !newComment.trim() || !place) return;
    setSubmitting(true);

    const { data, error } = await supabase
      .from('comments')
      .insert({
        place_id: place.id,
        user_id: user.id,
        comment_content: newComment.trim(),
      } as never)
      .select(`
        *,
        profiles:user_id (nickname, avatar_url)
      `)
      .single();

    if (!error && data) {
      setComments((prev) => [data as unknown as CommentWithProfile, ...prev]);
      setNewComment('');
    }
    setSubmitting(false);
  };

  const handleDelete = async (commentId: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', commentId)
      .eq('user_id', user.id);
    if (!error) setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  if (loading) return <LoadingSpinner fullScreen />;

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <StateMessage
          icon={AlertCircle}
          title="加载失败，请刷新重试"
          tone="error"
          action={<Link href="/" className="text-xs hover:underline" style={{ color: 'var(--primary)' }}>返回地图</Link>}
        />
      </div>
    );
  }

  if (!place) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <StateMessage
          icon={MapPin}
          title="点位不存在"
          action={<Link href="/" className="text-xs hover:underline" style={{ color: 'var(--primary)' }}>返回地图</Link>}
        />
      </div>
    );
  }

  const typeInfo = typeLabels[place.place_type] ?? { label: '', color: '#666' };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <div className="shrink-0 px-4 h-12 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <Link href="/" style={{ color: 'var(--text-muted)' }} className="hover:brightness-125">
          <ArrowLeft size={18} />
        </Link>
        <h1 className="text-sm font-semibold font-display truncate" style={{ color: 'var(--text-primary)' }}>
          {place.city_name}
        </h1>
        <span
          className="shrink-0 text-[10px] font-medium px-2.5 py-0.5 rounded-full ml-auto"
          style={{ background: `${typeInfo.color}20`, color: typeInfo.color, border: `1px solid ${typeInfo.color}30` }}
        >
          {typeInfo.label}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto px-4 py-5 space-y-4">
          {/* Place info */}
          <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
            {place.lyric_text && (
              <p className="text-sm italic text-center leading-relaxed font-display" style={{ color: 'var(--text-secondary)' }}>
                &ldquo;{place.lyric_text}&rdquo;
              </p>
            )}
            <div className="text-center">
              <h2 className="font-semibold font-display" style={{ color: 'var(--text-primary)' }}>{place.song_title}</h2>
              {place.album_name && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>专辑：{place.album_name}</p>}
            </div>
            <div className="flex items-center justify-center gap-4 text-xs pt-2" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>
              <span>📍 {place.country_area}</span>
              <span>🏷️ {checkinCount} 人已打卡</span>
            </div>
            {place.place_story && (
              <p className="text-xs leading-relaxed rounded-lg p-3" style={{ color: 'var(--text-secondary)', background: 'var(--glass-bg)' }}>
                {place.place_story}
              </p>
            )}
            <Link
              href={`/checkin/${place.slug}`}
              className="block text-center w-full py-3 rounded-full text-sm font-semibold transition-all hover:brightness-110"
              style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
            >
              去打卡
            </Link>
          </div>

          {/* Comments section */}
          <div className="rounded-2xl p-4" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-4">
              <MessageCircle size={13} style={{ color: 'var(--primary)' }} />
              <span className="text-xs font-medium font-display" style={{ color: 'var(--text-primary)' }}>
                评论 ({comments.length})
              </span>
            </div>

            <div className="space-y-4">
              {comments.length === 0 ? (
                <StateMessage
                  icon={MessageCircle}
                  title="还没有评论"
                  description="来写下第一条吧"
                  className="!p-6"
                />
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 overflow-hidden"
                      style={{ background: 'var(--gradient-glow)' }}
                    >
                      {comment.profiles?.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- 头像可能来自未配置 OAuth/CDN 域名，保留原生 img 避免 Next Image 运行时域名错误
                        <img src={comment.profiles.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span style={{ color: '#1a1512', fontWeight: 700 }}>
                          {comment.profiles?.nickname?.[0] ?? '?'}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                          {comment.profiles?.nickname ?? '未知用户'}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {new Date(comment.created_at).toLocaleDateString('zh-CN')}
                        </span>
                        {user && comment.user_id === user.id && (
                          <button
                            onClick={() => handleDelete(comment.id)}
                            className="ml-auto hover:brightness-150 transition-all"
                            style={{ color: 'var(--text-muted)' }}
                            title="删除"
                            aria-label="删除这条评论"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {comment.comment_content}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {hasMore && (
              <button
                onClick={() => place && loadComments(place.id, page + 1)}
                className="w-full mt-4 py-2 text-xs transition-all hover:brightness-125"
                style={{ color: 'var(--text-muted)' }}
              >
                加载更多
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Comment input */}
      {user ? (
        <div
          className="shrink-0 px-4 py-3 flex gap-2"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-overlay)', backdropFilter: 'blur(20px)' }}
        >
          <input
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="写下你的评论..."
            maxLength={200}
            className="flex-1 px-3 py-2.5 rounded-xl text-sm outline-none transition-all"
            style={{
              background: 'var(--glass-bg)',
              border: '1px solid var(--glass-border)',
              color: 'var(--text-primary)',
            }}
            onFocus={(e) => { e.target.style.borderColor = 'rgba(212,184,134,0.3)'; }}
            onBlur={(e) => { e.target.style.borderColor = 'var(--glass-border)'; }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
            }}
          />
          <button
            onClick={handleSubmit}
            disabled={!newComment.trim() || submitting}
            aria-label="发送评论"
            className="px-4 py-2.5 rounded-xl disabled:opacity-40 transition-all"
            style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
          >
            <Send size={16} />
          </button>
        </div>
      ) : (
        <div className="shrink-0 text-center py-4">
          <Link href="/login" className="text-xs hover:underline" style={{ color: 'var(--primary)' }}>
            登录后发表评论
          </Link>
        </div>
      )}

      <div className="shrink-0 px-4 py-4 text-center">
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          歌词版权归属所属唱片公司，本网站仅歌迷非公益情怀使用
        </p>
      </div>
    </div>
  );
}

export default function PlaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AuthProvider>
      <PlaceDetailContent params={params} />
    </AuthProvider>
  );
}