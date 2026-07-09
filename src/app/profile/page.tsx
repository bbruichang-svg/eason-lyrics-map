'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { MapPin, Disc3, Edit3, ArrowLeft, Trophy, Heart } from 'lucide-react';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { LOCATIONS } from '@/data/locations';
import { useCheckins } from '@/hooks/useCheckins';
import { useWishlist } from '@/hooks/useWishlist';
import type { Profile } from '@/types/database';
import LoadingSpinner from '@/components/LoadingSpinner';
import CalendarHeatmap from '@/components/CalendarHeatmap';
import CheckinCharts from '@/components/CheckinCharts';
import BottomNav from '@/components/BottomNav';
import dynamic from 'next/dynamic';

const MiniMap = dynamic(() => import('./MiniMap'), { ssr: false });

function ProfileContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { checkins, error: checkinsError } = useCheckins();
  const { wishlist: wishedIds, toggle: toggleWish } = useWishlist();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'stats' | 'charts' | 'wishlist' | 'timeline'>('stats');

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
    await supabase
      .from('profiles')
      .update({ nickname: nickname.trim(), user_bio: bio || null })
      .eq('user_id', user.id);
    setProfile((prev) => prev ? { ...prev, nickname: nickname.trim(), user_bio: bio || null } : prev);
    setEditing(false);
    setSaving(false);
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

  if (authLoading) return <LoadingSpinner fullScreen />;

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
              <p className="text-xs text-center py-2 rounded-lg" style={{ background: 'rgba(181,75,75,0.1)', color: '#b54b4b' }}>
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
            <div className="flex gap-3">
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
                </p>
                <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min((checkins.length / 40) * 100, 100)}%`,
                      background: 'var(--gradient-glow)',
                      transition: 'width 0.6s ease',
                    }}
                  />
                </div>
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{checkins.length}/40</span>
            </div>
          </div>

          {/* Tabs */}
          <div
            className="flex gap-1 rounded-xl p-1"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            {(['stats', 'charts', 'wishlist', 'timeline'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="flex-1 py-2 rounded-lg text-xs font-medium transition-all"
                style={{
                  background: activeTab === tab ? 'var(--glass-bg)' : 'transparent',
                  color: activeTab === tab ? 'var(--primary)' : 'var(--text-muted)',
                  border: activeTab === tab ? '1px solid var(--glass-border)' : '1px solid transparent',
                }}
              >
                {tab === 'stats' ? '足迹总览' : tab === 'charts' ? '数据' : tab === 'wishlist' ? '想去' : '打卡记录'}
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
                  <MiniMap />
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

          {/* Wishlist tab */}
          {activeTab === 'wishlist' && (
            <div className="space-y-2.5">
              {wishedIds.length === 0 ? (
                <div className="rounded-2xl p-8 text-center" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                  <Heart size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 12px', opacity: 0.5 }} />
                  <p className="text-sm font-display mb-1" style={{ color: 'var(--text-secondary)' }}>还没有想去的地标</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>在地图上点击地标卡片旁的 ♡ 标记想去</p>
                  <button onClick={() => router.push('/')} className="mt-4 px-5 py-2 rounded-full text-xs font-semibold" style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}>
                    去地图看看
                  </button>
                </div>
              ) : (
                LOCATIONS.filter((l) => wishedIds.includes(l.id)).map((loc) => (
                  <div key={loc.id} className="rounded-xl p-3.5 flex items-center gap-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0">
                      <Image src={loc.cover} alt="" fill sizes="40px" className="object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{loc.name}</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{loc.city} · {loc.country}</p>
                    </div>
                    <button onClick={() => toggleWish(loc.id)} aria-label={`将${loc.name}移出想去清单`} className="shrink-0 transition-all hover:scale-110">
                      <Heart size={16} style={{ color: '#b54b4b', fill: '#b54b4b' }} />
                    </button>
                    <button onClick={() => router.push(`/checkin/${loc.id}`)} className="shrink-0 px-3 py-1.5 rounded-full text-[10px] font-semibold" style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}>
                      去打卡
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Timeline */}
          {activeTab === 'timeline' && (
            <div className="space-y-2.5">
              {checkins.length === 0 ? (
                <div
                  className="rounded-2xl p-8 text-center"
                  style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}
                >
                  <Disc3 size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 12px', opacity: 0.5 }} />
                  <p className="text-sm font-display mb-1" style={{ color: 'var(--text-secondary)' }}>还没有足迹</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>去地图上探索，点亮首个地标吧</p>
                  <button
                    onClick={() => router.push('/')}
                    className="mt-4 px-5 py-2 rounded-full text-xs font-semibold"
                    style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
                  >
                    去地图
                  </button>
                </div>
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
                            {loc && <Image src={loc.cover} alt="" fill sizes="32px" className="object-cover" />}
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