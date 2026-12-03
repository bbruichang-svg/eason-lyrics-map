'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Disc3, Edit3, ArrowLeft, Trophy, Heart, MessageCircle } from 'lucide-react';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import CoverImage from '@/components/CoverImage';
import { supabase } from '@/lib/supabase';
import { LOCATIONS } from '@/data/locations';
import { useCheckins } from '@/hooks/useCheckins';
import { useWishlist } from '@/hooks/useWishlist';
import { useMyComments } from '@/hooks/useMyComments';
import { computeAchievements } from '@/utils/achievements';
import type { Profile } from '@/types/database';
import { SkeletonList, ProfileSkeleton } from '@/components/Skeleton';
import StateMessage from '@/components/StateMessage';
import CalendarHeatmap from '@/components/CalendarHeatmap';
import CheckinCharts from '@/components/CheckinCharts';
import BottomNav from '@/components/BottomNav';
import dynamic from 'next/dynamic';

const MiniMap = dynamic(() => import('./MiniMap'), { ssr: false });

// Achievements panel: renders the computeAchievements() result as a badge
// grid + song-family progress list. Pure presentation over checkins - no data
// fetching. Defined here (not its own file) because it's profile-specific.
function AchievementsPanel({ checkins }: { checkins: ReturnType<typeof useCheckins>['checkins'] }) {
  const a = useMemo(() => computeAchievements(checkins), [checkins]);

  const milestones = [10, 30, 50, a.citiesTotal];
  const nextMilestone = milestones.find((m) => a.citiesLit < m) ?? a.citiesTotal;

  const cards: { label: string; value: string; sub: string }[] = [
    { label: '城市点亮', value: `${a.citiesLit}/${a.citiesTotal}`, sub: `距下一里程碑 ${nextMilestone} 城` },
    { label: '实地踏足', value: `${a.realCheckins}`, sub: '实地 GPS 打卡次数' },
    { label: '足迹国家', value: `${a.countries}`, sub: '到访过的国家/地区数' },
    { label: '演唱会城市', value: `${a.concertCitiesVisited}/${a.concertCitiesTotal}`, sub: '到访过的巡演城市数' },
    { label: '连续天数', value: `${a.streakDays}`, sub: '最近一次的连续打卡' },
    { label: '同歌家族', value: `${a.familiesComplete}/${a.familiesTotal}`, sub: '已全点亮的歌曲家族' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        {cards.map((c) => (
          <div key={c.label} className="hud-panel hud-corners rounded-lg p-3.5">
            <div className="text-[10px] uppercase tracking-[0.24em]" style={{ color: 'var(--text-muted)' }}>{c.label}</div>
            <div className="mt-1.5 font-numeric text-2xl font-semibold" style={{ color: 'var(--primary)' }}>{c.value}</div>
            <div className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="hud-panel hud-corners rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <Trophy size={14} style={{ color: 'var(--primary)' }} />
            同歌家族完成度
          </div>
          <span className="font-numeric text-xs" style={{ color: 'var(--text-muted)' }}>
            {a.familiesComplete}/{a.familiesTotal} 已点亮
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'rgba(247,247,247,0.08)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${a.familiesTotal ? (a.familiesComplete / a.familiesTotal) * 100 : 0}%`,
              background: 'linear-gradient(90deg, var(--lyric-color), var(--accent))',
            }}
          />
        </div>
        <div className="mt-3 space-y-1.5">
          {a.families.map((f) => (
            <div key={f.name} className="flex items-center gap-2 text-xs">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: f.complete ? 'var(--checked)' : 'var(--text-muted)', boxShadow: f.complete ? '0 0 8px var(--checked)' : 'none' }}
              />
              <span className="min-w-0 flex-1 truncate" style={{ color: f.complete ? 'var(--primary)' : 'var(--text-secondary)' }}>
                《{f.name}》
              </span>
              <span className="font-numeric" style={{ color: 'var(--text-muted)' }}>{f.lit}/{f.total}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Concert footprint: concert-tour cities the user has visited.
          Matched by city name; a concert city without a lyric landmark can't
          be "visited" via checkins, so it stays aspirational. */}
      <div className="hud-panel hud-corners rounded-lg p-4">
        <Link href="/concerts" className="flex items-center justify-between transition hover:brightness-110">
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <Disc3 size={14} style={{ color: 'var(--primary)' }} />
            巡演足迹
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>查看时间线 →</span>
          </div>
          <span className="font-numeric text-xs" style={{ color: 'var(--text-muted)' }}>
            {a.concertCitiesVisited}/{a.concertCitiesTotal} 城
          </span>
        </Link>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'rgba(247,247,247,0.08)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${a.concertCitiesTotal ? (a.concertCitiesVisited / a.concertCitiesTotal) * 100 : 0}%`,
              background: 'linear-gradient(90deg, var(--concert-color), var(--accent))',
            }}
          />
        </div>
        {a.concertVisited.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {a.concertVisited.map((v) => (
              <span
                key={v.city.id}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px]"
                style={{ borderColor: 'rgba(var(--text-primary-rgb),0.12)', background: 'var(--glass-bg)', color: 'var(--text-secondary)' }}
                title={`${v.city.city}：${v.city.shows} 场`}
              >
                {v.city.city}
                <span className="font-numeric" style={{ color: 'var(--text-muted)' }}>{v.city.shows}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            去过陈奕迅开过演唱会的城市打卡，就会出现在这里。
          </p>
        )}
      </div>
    </div>
  );
}

function MyCommentsPanel({
  comments,
  loading,
  error,
}: {
  comments: ReturnType<typeof useMyComments>['comments'];
  loading: boolean;
  error: string | null;
}) {
  if (loading) {
    return <SkeletonList count={3} />;
  }
  if (error) {
    return (
      <StateMessage
        icon={MessageCircle}
        title={error}
        tone="error"
        className="!p-6"
      />
    );
  }
  if (comments.length === 0) {
    return (
      <StateMessage
        icon={MessageCircle}
        title="还没有评论"
        description="去点位详情页留下你的故事吧"
        className="!p-6"
      />
    );
  }
  return (
    <div className="space-y-2.5">
      {comments.map((c) => (
        <Link
          key={c.id}
          href={c.placeSlug ? `/place/${c.placeSlug}` : '/'}
          className="block rounded-xl p-3.5 transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
          style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
        >
          <div className="flex items-center gap-2">
            <MessageCircle size={12} style={{ color: 'var(--primary)' }} />
            <span className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {c.cityName || '未知城市'}
            </span>
            <span className="ml-auto text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
              {new Date(c.createdAt).toLocaleDateString('zh-CN')}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed line-clamp-3" style={{ color: 'var(--text-secondary)' }}>
            {c.content}
          </p>
          {c.hasNewReply && (
            <div className="mt-2 inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--lyric-color)' }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--lyric-color)', boxShadow: '0 0 6px var(--lyric-color)' }} />
              有新回复
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}

// Wishlist grouped by country with regional progress: "已点亮 N/M 城" per
// country turns the flat wishlist into a completion signal ("you've done 3 in
// Japan, finish the rest"). Pure data - no new table, no external maps. The
// full route-recommendation (OSRM/Mapbox) is deferred; this is the lightweight
// "where to go next" nudge.
function WishlistPanel({
  wishedIds,
  checkedIds,
  onToggleWish,
  onGoToCheckin,
}: {
  wishedIds: string[];
  checkedIds: Set<string>;
  onToggleWish: (id: string) => void;
  onGoToCheckin: (slug: string) => void;
}) {
  // Group wished LOCATIONS by country, first-seen order.
  const wishedLocs = LOCATIONS.filter((l) => wishedIds.includes(l.id));
  const groups = useMemo(() => {
    const map = new Map<string, typeof wishedLocs>();
    for (const loc of wishedLocs) {
      const list = map.get(loc.country) ?? [];
      list.push(loc);
      map.set(loc.country, list);
    }
    return [...map.entries()];
  }, [wishedLocs]);

  if (wishedLocs.length === 0) {
    return (
      <StateMessage
        icon={Heart}
        title="还没有想去的地标"
        description="在地图上点击地标卡片旁的 ♡ 标记想去"
        className="!p-8"
      />
    );
  }

  return (
    <div className="space-y-3">
      {groups.map(([country, locs]) => {
        // Regional progress: how many of this country's LOCATIONS are lit.
        const countryTotal = LOCATIONS.filter((l) => l.country === country).length;
        const countryLit = LOCATIONS.filter((l) => l.country === country && checkedIds.has(l.id)).length;
        const complete = countryLit === countryTotal;
        return (
          <div key={country}>
            <div className="flex items-center gap-2 px-1 pb-1.5">
              <span className="text-[10px] uppercase tracking-[0.28em]" style={{ color: 'var(--text-muted)' }}>{country}</span>
              <span
                className="font-numeric text-[10px]"
                style={{ color: complete ? 'var(--checked)' : 'var(--text-muted)' }}
              >
                已点亮 {countryLit}/{countryTotal}
              </span>
              {complete && (
                <span className="text-[10px]" style={{ color: 'var(--checked)' }}>· 已点亮全境</span>
              )}
            </div>
            <div className="space-y-2">
              {locs.map((loc) => (
                <div key={loc.id} className="rounded-xl p-3.5 flex items-center gap-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0">
                    <CoverImage src={loc.cover} alt="" fill sizes="40px" className="object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{loc.name}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{loc.city} · {loc.country}</p>
                  </div>
                  <button onClick={() => onToggleWish(loc.id)} aria-label={`将${loc.name}移出想去清单`} className="shrink-0 transition-all hover:scale-110">
                    <Heart size={16} style={{ color: '#b54b4b', fill: '#b54b4b' }} />
                  </button>
                  {checkedIds.has(loc.id) ? (
                    <button onClick={() => onGoToCheckin(loc.id)} className="shrink-0 px-3 py-1.5 rounded-full text-[10px] font-semibold" style={{ background: 'rgba(var(--checked-rgb),0.15)', color: 'var(--checked)', border: '1px solid rgba(var(--checked-rgb),0.3)' }}>
                      已点亮 · 查看
                    </button>
                  ) : (
                    <button onClick={() => onGoToCheckin(loc.id)} className="shrink-0 px-3 py-1.5 rounded-full text-[10px] font-semibold" style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}>
                      去打卡
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProfileContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { checkins, loading: checkinsLoading, error: checkinsError } = useCheckins();
  const { wishlist: wishedIds, toggle: toggleWish } = useWishlist();
  const { comments: myComments, loading: commentsLoading, error: commentsError, newReplyCount } = useMyComments();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'stats' | 'charts' | 'wishlist' | 'achievements' | 'comments' | 'timeline'>('stats');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .single()
      .then(({ data, error }) => {
        if (error) {
          console.error('[profile] load failed:', error.message);
          setProfileError(true);
        } else if (data) {
          setProfile(data);
          setNickname(data.nickname);
          setBio(data.user_bio ?? '');
        }
      });
  }, [user]);

  const saveProfile = async () => {
    if (!user || !nickname.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ nickname: nickname.trim(), user_bio: bio || null })
        .eq('user_id', user.id);
      if (error) {
        toast('昵称保存失败，请重试', { type: 'error' });
        return;
      }
      setProfile((prev) => prev ? { ...prev, nickname: nickname.trim(), user_bio: bio || null } : prev);
      setEditing(false);
      toast('已保存', { type: 'success' });
    } catch {
      toast('昵称保存失败，请重试', { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Stats
  const checkedIds = new Set(checkins.map((c) => c.locationId));
  const checkedLocs = LOCATIONS.filter((l) => checkedIds.has(l.id));
  const realCount = checkins.filter((c) => c.checkType === 'real').length;
  const virtualCount = checkins.filter((c) => c.checkType === 'virtual').length;
  const uniqueCities = [...new Set(checkedLocs.map((l) => l.city))];
  const uniqueCountries = [...new Set(checkedLocs.map((l) => l.country))];

  // Achievement tiers
  const tiers = [
    { label: '初出茅庐', min: 0, icon: '🌱' },
    { label: '足迹渐远', min: 3, icon: '🚶' },
    { label: 'Eason旅人', min: 8, icon: '🗺️' },
    { label: '全球奔赴', min: 15, icon: '✈️' },
    { label: '忠实歌迷', min: 25, icon: '🎤' },
    { label: 'Eason传奇', min: 40, icon: '👑' },
  ];
  const currentTier = [...tiers].reverse().find((t) => checkins.length >= t.min) ?? tiers[0];
  const nextTier = tiers.find((t) => checkins.length < t.min);
  const isMaxTier = !nextTier;

  if (authLoading) return <ProfileSkeleton />;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-base)' }}>
      {/* Header */}
      <div
        className="shrink-0 px-4 h-12 flex items-center gap-3"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <button onClick={() => router.push('/')} aria-label="返回首页" style={{ color: 'var(--text-muted)' }} className="hover:brightness-125">
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-sm font-semibold font-display" style={{ color: 'var(--text-primary)' }}>我的足迹</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto px-4 py-5 space-y-4">
          {/* Profile card */}
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            {(profileError || checkinsError) && (
              <p className="text-xs text-center py-2 rounded-lg" style={{ background: 'rgba(var(--danger-rgb),0.1)', color: 'var(--danger)' }}>
                {profileError ? '资料加载失败，请刷新重试' : checkinsError}
              </p>
            )}
            <div className="flex items-start gap-4">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center text-lg shrink-0 overflow-hidden"
                style={{ background: 'var(--gradient-glow)', boxShadow: '0 0 16px rgba(212,184,134,0.15)' }}
              >
                {profile?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 头像可能来自未配置 OAuth/CDN 域名，保留原生 img 避免 Next Image 运行时域名错误
                  <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span style={{ color: '#1a1512', fontWeight: 700, fontSize: 20 }}>
                    {nickname?.[0] ?? '🎵'}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                {editing ? (
                  <div className="space-y-2">
                    <input
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--glass-border)',
                        background: 'var(--glass-bg)',
                        color: 'var(--text-primary)',
                        fontSize: 13,
                      }}
                      className="outline-none focus:border-[var(--glass-border-hover)]"
                      maxLength={20}
                      placeholder="昵称"
                    />
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--glass-border)',
                        background: 'var(--glass-bg)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        resize: 'none',
                      }}
                      className="outline-none focus:border-[var(--glass-border-hover)]"
                      rows={2}
                      maxLength={100}
                      placeholder="个人简介"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={saveProfile}
                        disabled={saving || !nickname.trim()}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold disabled:opacity-50"
                        style={{
                          background: 'var(--gradient-glow)',
                          color: '#1a1512',
                        }}
                      >
                        {saving ? '保存中...' : '保存'}
                      </button>
                      <button
                        onClick={() => { setEditing(false); setNickname(profile?.nickname ?? ''); setBio(profile?.user_bio ?? ''); }}
                        className="px-4 py-1.5 rounded-full text-xs"
                        style={{ border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-sm font-display" style={{ color: 'var(--text-primary)' }}>
                        {profile?.nickname ?? '歌迷'}
                      </h2>
                      {profile?.user_bio && (
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{profile.user_bio}</p>
                      )}
                    </div>
                    <button
                      onClick={() => setEditing(true)}
                      aria-label="编辑资料"
                      style={{ color: 'var(--text-muted)' }}
                      className="hover:brightness-125"
                    >
                      <Edit3 size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 sm:flex sm:gap-3 gap-2">
              {[
                { label: '总打卡', value: checkins.length, color: 'var(--text-primary)' },
                { label: '实地', value: realCount, color: '#6b9e7a' },
                { label: '云打卡', value: virtualCount, color: '#5b8fa8' },
                { label: '城市', value: uniqueCities.length, color: 'var(--text-primary)' },
                { label: '国家', value: uniqueCountries.length, color: 'var(--text-primary)' },
              ].map((stat) => (
                <div key={stat.label} className="flex-1 text-center">
                  <p className="text-base font-bold" style={{ color: stat.color }}>{stat.value}</p>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Achievement Tier */}
            <div
              className="rounded-xl px-4 py-2.5 flex items-center gap-3"
              style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
            >
              <span className="text-lg">{currentTier.icon}</span>
              <div className="flex-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {currentTier.label}
                  {isMaxTier && (
                    <span className="ml-1.5 text-[10px]" style={{ color: 'var(--checked)' }}>· 已满级 ✨</span>
                  )}
                </p>
                <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: isMaxTier
                        ? '100%'
                        : `${Math.min((checkins.length / (nextTier!.min)) * 100, 100)}%`,
                      background: 'var(--gradient-glow)',
                      transition: 'width 0.6s ease',
                    }}
                  />
                </div>
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {isMaxTier ? `${checkins.length} 城` : `${checkins.length}/${nextTier!.min}`}
              </span>
            </div>
          </div>

          {/* Tabs */}
          <div
            className="flex gap-1.5 rounded-xl p-1"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            {(['stats', 'charts', 'wishlist', 'achievements', 'comments', 'timeline'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="relative flex-1 py-2.5 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: activeTab === tab ? 'var(--glass-bg)' : 'transparent',
                  color: activeTab === tab ? 'var(--primary)' : 'var(--text-muted)',
                  border: activeTab === tab ? '1px solid var(--glass-border)' : '1px solid transparent',
                }}
              >
                {tab === 'stats' ? '足迹总览' : tab === 'charts' ? '数据' : tab === 'wishlist' ? '想去' : tab === 'achievements' ? '成就' : tab === 'comments' ? '我的评论' : '打卡记录'}
                {tab === 'comments' && newReplyCount > 0 && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
                    style={{ background: 'var(--lyric-color)', boxShadow: '0 0 6px var(--lyric-color)' }}
                    aria-label={`${newReplyCount} 个点位有新回复`}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Stats tab */}
          {activeTab === 'stats' && (
            <div className="space-y-4">
              {/* Mini map */}
              <div
                className="rounded-2xl overflow-hidden"
                style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
              >
                <div className="px-4 pt-3 pb-2 flex items-center gap-2">
                  <MapPin size={13} style={{ color: 'var(--primary)' }} />
                  <span className="text-xs font-medium font-display" style={{ color: 'var(--text-primary)' }}>我的足迹地图</span>
                  <span className="text-[10px] ml-auto" style={{ color: 'var(--text-muted)' }}>
                    {checkedLocs.length} 个地点
                  </span>
                </div>
                <div className="h-48">
                  <MiniMap checkins={checkins} />
                </div>
              </div>

              {/* Regional breakdown */}
              <div
                className="rounded-2xl p-4"
                style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Trophy size={13} style={{ color: 'var(--primary)' }} />
                  <span className="text-xs font-medium font-display" style={{ color: 'var(--text-primary)' }}>分布</span>
                </div>
                {uniqueCountries.length === 0 ? (
                  <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>还没有点亮过足迹</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {[...new Map(checkedLocs.map((l) => [l.city, l.country]))].map(([city, country]) => (
                      <div
                        key={city}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg"
                        style={{ background: 'var(--glass-bg)' }}
                      >
                        <MapPin size={12} style={{ color: 'var(--primary)' }} />
                        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{city}</span>
                        <span className="text-[10px] ml-auto" style={{ color: 'var(--text-muted)' }}>{country}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => router.push('/')}
                  className="w-full mt-3 py-2 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background: 'var(--gradient-glow)',
                    color: '#1a1512',
                  }}
                >
                  继续探索地图
                </button>
              </div>

              <CalendarHeatmap checkins={checkins} />
            </div>
          )}

          {/* Charts tab */}
          {activeTab === 'charts' && (
            <CheckinCharts
              checkins={checkins}
              locations={checkedLocs}
            />
          )}

          {/* Wishlist tab - grouped by country with regional progress.
              Each country shows "已点亮 N/M 城" so the wishlist reads as a
              "what's left to finish here" signal, not just a flat list. */}
          {activeTab === 'wishlist' && (
            <WishlistPanel
              wishedIds={wishedIds}
              checkedIds={checkedIds}
              onToggleWish={async (id) => {
                try {
                  await toggleWish(id);
                } catch {
                  toast('同步失败，已恢复本地', { type: 'error' });
                }
              }}
              onGoToCheckin={(slug) => router.push(checkedIds.has(slug) ? `/place/${slug}` : `/checkin/${slug}`)}
            />
          )}

          {/* Achievements */}
          {activeTab === 'achievements' && (
            checkinsLoading ? <SkeletonList count={4} /> : <AchievementsPanel checkins={checkins} />
          )}

          {/* My comments */}
          {activeTab === 'comments' && (
            <MyCommentsPanel
              comments={myComments}
              loading={commentsLoading}
              error={commentsError}
            />
          )}

          {/* Timeline */}
          {activeTab === 'timeline' && (
            <div className="space-y-2.5">
              {checkinsLoading ? (
                <SkeletonList count={4} />
              ) : checkins.length === 0 ? (
                <StateMessage
                  icon={Disc3}
                  title="还没有足迹"
                  description="去地图上探索，点亮首个地标吧"
                  action={<button onClick={() => router.push('/')} className="px-5 py-2 rounded-full text-xs font-semibold" style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}>去地图</button>}
                  className="!p-8"
                />
              ) : (
                checkins.map((c) => {
                  const loc = LOCATIONS.find((l) => l.id === c.locationId);
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl p-3.5 space-y-2"
                      style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0"
                            style={{ boxShadow: 'inset 0 0 0 1px rgba(212,184,134,0.1)' }}
                          >
                            {loc && <CoverImage src={loc.cover} alt="" fill sizes="32px" className="object-cover" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                              {loc?.name ?? c.locationId}
                            </p>
                            {loc?.songs[0] && (
                              <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                                《{loc.songs[0].name}》
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full"
                          style={{
                            background: c.checkType === 'real' ? 'rgba(107,158,122,0.15)' : 'rgba(91,143,168,0.15)',
                            color: c.checkType === 'real' ? '#6b9e7a' : '#5b8fa8',
                          }}
                        >
                          {c.checkType === 'real' ? '📍实地' : '☁️云打卡'}
                        </span>
                      </div>
                      {c.content && (
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {c.content}
                        </p>
                      )}
                      {c.photos.length > 0 && (
                        <div className="flex gap-1.5 overflow-x-auto">
                          {c.photos.map((url, i) => (
                            <div key={i} className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0" style={{ border: '1px solid var(--border)' }}>
                              <Image src={url} alt="" fill sizes="56px" className="object-cover" />
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {new Date(c.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 px-4 py-4 text-center">
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          歌词版权归属所属唱片公司，本网站仅歌迷非公益情怀使用
        </p>
      </div>

      <BottomNav />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AuthProvider>
      <ProfileContent />
    </AuthProvider>
  );
}