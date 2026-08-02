'use client';

import { useState, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import CoverImage from '@/components/CoverImage';
import { ArrowLeft, MapPin, Camera, X, CheckCircle, Music, Loader2, Share2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { getLocationById } from '@/data/locations';
import { useCheckins } from '@/hooks/useCheckins';
import { MAX_PHOTOS_PER_CHECKIN, MAX_PHOTO_SIZE_BYTES } from '@/utils/constants';
import { distanceMeters } from '@/lib/utils';

// Real GPS check-in is only valid when the user is within this distance (meters)
// of the landmark. Mirrors the advertised "≤500 米核验" feature.
const REAL_CHECKIN_RADIUS_M = 500;
import CheckinCelebration from '@/components/CheckinCelebration';
import SharePoster from '@/components/SharePoster';
import StateMessage from '@/components/StateMessage';

type CheckinStep = 'verify' | 'form' | 'success';

function CheckinContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { checkins, loading: checkinsLoading } = useCheckins();
  // Dynamic route param may be URL-encoded (e.g. "%E5%AF%8C%E5%A3%AB%E5%B1%B1");
  // decode for both static lookup and Supabase slug queries.
  const slug = decodeURIComponent(id);
  const location = getLocationById(id);

  const [step, setStep] = useState<CheckinStep>('verify');
  const [verifying, setVerifying] = useState(false);
  const [checkType, setCheckType] = useState<'real' | 'virtual'>('virtual');
  const [checkCoords, setCheckCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);

  if (!location) {
    return (
      <div className="flex h-full items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <StateMessage icon={MapPin} title="地点不存在" tone="error" />
      </div>
    );
  }

  // Pre-check: songs_places has UNIQUE(user_id, place_id), so a repeat
  // check-in always fails with 23505 at submit time. Surface the existing
  // check-in up front instead of letting the user walk into a doomed flow.
  const existingCheckin = checkins.find((c) => c.locationId === location.id);
  const alreadyCheckedIn = !!existingCheckin;

  const handleVerify = () => {
    setVerifying(true);
    setVerifyMessage(null);
    if (!navigator.geolocation) {
      setTimeout(() => { setVerifying(false); setCheckType('virtual'); setStep('form'); }, 1200);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = distanceMeters(pos.coords.latitude, pos.coords.longitude, location.lat, location.lng);
        setVerifying(false);
        if (dist <= REAL_CHECKIN_RADIUS_M) {
          setCheckType('real');
          setCheckCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setVerifyMessage(null);
        } else {
          // Too far from the landmark to count as an on-site check-in;
          // fall back to virtual with a note instead of silently faking "real".
          setCheckType('virtual');
          setCheckCoords(null);
          setVerifyMessage(`你距离「${location.name}」约 ${Math.round(dist / 1000) || 1} 公里，已转为云打卡`);
        }
        setStep('form');
      },
      () => { setVerifying(false); setCheckType('virtual'); setStep('form'); },
      { timeout: 5000, enableHighAccuracy: true }
    );
  };

  const handleDemoCheckin = () => {
    setCheckType('virtual');
    setCheckCoords(null);
    setVerifyMessage(null);
    setStep('form');
  };

  const compressImage = async (file: File): Promise<File> => {
    // Phone cameras write EXIF orientation tags; browsers used to ignore them,
    // so portrait photos could end up rotated after re-encoding. Modern browsers
    // support createImageBitmap({ imageOrientation: 'from-image' }) which
    // bakes the EXIF rotation into the bitmap pixels. Fall back to a plain
    // Image if the API is unavailable (older Safari/private mode).
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const canvas = document.createElement('canvas');
      let { width, height } = bitmap;
      const MAX = 1200;
      if (width > MAX || height > MAX) {
        if (width > height) { height = (height / width) * MAX; width = MAX; }
        else { width = (width / height) * MAX; height = MAX; }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close?.();
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.8));
      if (!blob) return file;
      if (blob.size <= MAX_PHOTO_SIZE_BYTES) {
        return new File([blob], file.name, { type: 'image/webp' });
      }
      const blob2 = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.6));
      return new File([blob2 ?? blob], file.name, { type: 'image/jpeg' });
    } catch {
      // Decode failed (corrupt/unsupported) — return the original file so
      // submit doesn't hang. Server will reject if it's truly invalid.
      return file;
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (photos.length + files.length > MAX_PHOTOS_PER_CHECKIN) {
      setError(`最多上传 ${MAX_PHOTOS_PER_CHECKIN} 张图片`);
      return;
    }
    const newFiles = [...photoFiles, ...files].slice(0, MAX_PHOTOS_PER_CHECKIN);
    setPhotoFiles(newFiles);

    const urls = await Promise.all(
      newFiles.map((f) => new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(f);
        reader.onload = () => resolve(reader.result as string);
      }))
    );
    setPhotos(urls);
    setError(null);
    e.target.value = '';
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    setPhotoFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!user) { router.push('/login'); return; }
    setSubmitting(true);
    setError(null);

    try {
      // Compress + upload in parallel (was sequential). Storage uploads are
      // the slowest step — parallelizing cuts wait time roughly N-fold for N
      // photos. Order is preserved via the resolved array so the gallery stays
      // in the order the user picked.
      const uploaded = await Promise.all(
        photoFiles.map(async (photo) => {
          const compressed = await compressImage(photo);
          const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('checkin-photos')
            .upload(fileName, compressed, { contentType: 'image/webp', upsert: false });
          if (uploadError || !uploadData) {
            console.warn('[checkin] photo upload failed:', uploadError?.message);
            return null;
          }
          const { data: urlData } = supabase.storage.from('checkin-photos').getPublicUrl(uploadData.path);
          return urlData?.publicUrl ?? null;
        })
      );
      const photoUrls = uploaded.filter((u): u is string => !!u);
      const photoFailures = uploaded.length - photoUrls.length;

      // Route param `id` is a LOCATIONS slug; checkins.place_id is a songs_places
      // UUID (FK), so resolve slug → UUID before inserting.
      const { data: place, error: placeError } = await supabase
        .from('songs_places')
        .select('id')
        .eq('slug', slug)
        .single();
      if (placeError || !place) {
        setError('该地点暂未开放，请稍后再试');
        setSubmitting(false);
        return;
      }

      const { error: checkinError } = await supabase.from('checkins').insert({
        user_id: user.id,
        place_id: place.id,
        check_type: checkType,
        check_photos: photoUrls.length > 0 ? photoUrls : null,
        check_note: content || null,
        check_lat: checkCoords?.lat ?? null,
        check_lng: checkCoords?.lng ?? null,
      });

      if (checkinError) {
        setError(checkinError.code === '23505' ? '你已经点亮过该地标足迹' : checkinError.message);
        setSubmitting(false);
        return;
      }

      setStep('success');
      // Surface photo upload failures after a successful checkin submit —
      // the checkin itself went through, but some photos may not have.
      if (photoFailures > 0) {
        setError(`打卡已提交，但 ${photoFailures} 张照片上传失败。`);
      }
    } catch (err) {
      setError('打卡失败，请重试');
      console.error(err);
    }
    setSubmitting(false);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* Header */}
      <div className="shrink-0 flex items-center gap-3 px-5 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => router.back()}
          aria-label="返回"
          className="w-9 h-9 rounded-full flex items-center justify-center transition-all"
          style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
        >
          <ArrowLeft className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
        </button>
        <div>
          <h1 className="font-display font-semibold text-base" style={{ color: 'var(--text-primary)' }}>
            打卡 · {location.name}
          </h1>
          <div className="flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{location.city} · {location.country}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Step 1: Verify */}
        {step === 'verify' && (
          <div className="flex flex-col items-center justify-center h-full p-8 space-y-8">
            {alreadyCheckedIn && existingCheckin ? (
              <>
                <div className="relative">
                  <div
                    className="w-32 h-32 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(107,158,122,0.1)', border: '1px solid rgba(107,158,122,0.2)' }}
                  >
                    <div className="w-[88px] h-[88px] rounded-full flex items-center justify-center" style={{ background: 'rgba(107,158,122,0.14)' }}>
                      <CheckCircle className="w-10 h-10" style={{ color: '#6b9e7a' }} />
                    </div>
                  </div>
                </div>
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-semibold font-display" style={{ color: 'var(--text-primary)' }}>已点亮足迹</h2>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    你已于 {new Date(existingCheckin.createdAt).toLocaleDateString('zh-CN')} 打卡过<br />
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>「{location.name}」</span>
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>每个地标仅可打卡一次</p>
                </div>
                <div className="w-full space-y-3">
                  <button
                    className="w-full py-3.5 rounded-full font-bold flex items-center justify-center gap-2 transition-all"
                    style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
                    onClick={() => router.push('/profile')}
                  >
                    <CheckCircle className="w-4 h-4" />查看我的足迹
                  </button>
                  <button
                    className="w-full py-3.5 rounded-full text-sm font-medium transition-all hover:brightness-125"
                    style={{ border: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}
                    onClick={() => router.push('/')}
                  >
                    返回地图
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="relative">
                  <div
                    className="w-32 h-32 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(212,184,134,0.08)', border: '1px solid rgba(212,184,134,0.2)' }}
                  >
                    <div className="w-[88px] h-[88px] rounded-full flex items-center justify-center" style={{ background: 'rgba(212,184,134,0.12)' }}>
                      <MapPin className="w-10 h-10" style={{ color: 'var(--primary)' }} />
                    </div>
                  </div>
                </div>
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-semibold font-display" style={{ color: 'var(--text-primary)' }}>验证位置</h2>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    开启定位，确认你已到达<br />
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>「{location.name}」</span>
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>无法到达？也可以直接演示打卡</p>
                </div>
                <div className="w-full space-y-3">
                  <button
                    className="w-full py-3.5 rounded-full font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
                    style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
                    onClick={handleVerify}
                    disabled={verifying || checkinsLoading}
                  >
                    {(verifying || checkinsLoading) && <Loader2 className="w-4 h-4 animate-spin" />}
                    {verifying ? '定位中…' : checkinsLoading ? '检查中…' : (<><MapPin className="w-4 h-4" />开启定位打卡</>)}
                  </button>
                  <button
                    className="w-full py-3.5 rounded-full text-sm font-medium transition-all hover:brightness-125"
                    style={{ border: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}
                    onClick={handleDemoCheckin}
                    disabled={verifying || checkinsLoading}
                  >
                    演示打卡（无需定位）
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 2: Form */}
        {step === 'form' && (
          <div className="p-5 space-y-5">
            <div
              className="flex gap-3 rounded-2xl p-3.5"
              style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
            >
              <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0">
                <CoverImage src={location.cover} alt="" fill sizes="56px" className="object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-semibold" style={{ color: 'var(--text-primary)' }}>{location.name}</p>
                {location.songs[0] && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <Music className="w-3 h-3" style={{ color: 'var(--primary)' }} />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>《{location.songs[0].name}》</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold self-start mt-0.5" style={{ color: checkType === 'real' ? '#6b9e7a' : '#5b8fa8' }}>
                <CheckCircle className="w-4 h-4" />
                {checkType === 'real' ? '已到达' : '云打卡'}
              </div>
            </div>

            {verifyMessage && (
              <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(91,143,168,0.12)', color: '#5b8fa8' }}>
                {verifyMessage}
              </p>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>打卡感想（选填）</label>
              <textarea
                className="w-full rounded-2xl p-4 text-sm resize-none outline-none transition-all"
                style={{
                  background: 'var(--glass-bg)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--text-primary)',
                }}
                onFocus={(e) => { e.target.style.borderColor = 'rgba(212,184,134,0.3)'; }}
                onBlur={(e) => { e.target.style.borderColor = 'var(--glass-border)'; }}
                rows={3}
                maxLength={100}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`在「${location.name}」，我感受到了…`}
              />
              <div className="flex justify-end">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{content.length}/100</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>上传照片（最多{MAX_PHOTOS_PER_CHECKIN}张）</label>
              <div className="grid grid-cols-4 gap-2">
                {photos.map((photo, idx) => (
                  <div key={idx} className="relative aspect-square rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 本地 FileReader data URL 预览，不走 Next Image 优化 */}
                    <img src={photo} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removePhoto(idx)}
                      aria-label={`删除第 ${idx + 1} 张照片`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ background: 'rgba(26,21,18,0.7)' }}
                    >
                      <X className="w-2.5 h-2.5" style={{ color: 'var(--text-primary)' }} />
                    </button>
                  </div>
                ))}
                {photos.length < MAX_PHOTOS_PER_CHECKIN && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="添加照片"
                    className="aspect-square rounded-xl flex items-center justify-center transition-all"
                    style={{ border: '2px dashed var(--glass-border)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(212,184,134,0.3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--glass-border)'; }}
                  >
                    <Camera className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
                  </button>
                )}
                <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
              </div>
            </div>

            {error && (
              <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(var(--danger-rgb),0.1)', color: 'var(--danger)' }}>
                {error}
              </p>
            )}
          </div>
        )}

        {/* Step 3: Success */}
        {step === 'success' && (
          <>
            <CheckinCelebration duration={4000} />
            <div className="flex flex-col items-center justify-center h-full p-8 space-y-8">
            <div className="relative">
              <div
                className="w-32 h-32 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(107,158,122,0.1)', border: '1px solid rgba(107,158,122,0.2)' }}
              >
                <div className="animate-check-bloom">
                  <CheckCircle className="w-14 h-14" style={{ color: '#6b9e7a' }} />
                </div>
              </div>
            </div>
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-bold font-display" style={{ color: 'var(--text-primary)' }}>打卡成功！</h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                我在<span className="font-semibold" style={{ color: 'var(--text-primary)' }}>「{location.name}」</span>完成打卡
              </p>
              {location.songs[0] && (
                <div
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full"
                  style={{ background: 'rgba(212,184,134,0.1)', border: '1px solid rgba(212,184,134,0.2)' }}
                >
                  <Music className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--primary)' }}>《{location.songs[0].name}》</span>
                </div>
              )}
            </div>
            <div className="w-full space-y-3">
              <div className="flex gap-3">
                <button
                  className="flex-1 py-3.5 rounded-full font-semibold transition-all"
                  style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
                  onClick={() => router.push('/profile')}
                >
                  查看足迹
                </button>
                <button
                  className="px-4 py-3.5 rounded-full transition-all shrink-0"
                  style={{ border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}
                  onClick={() => setShowShare(true)}
                  aria-label="生成分享海报"
                >
                  <Share2 size={16} />
                </button>
              </div>
              <button
                className="w-full py-3.5 rounded-full text-sm font-medium transition-all hover:brightness-125"
                style={{ border: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}
                onClick={() => router.push('/')}
              >
                返回地图
              </button>
            </div>
          </div>
          </>
        )}
      </div>

      {step === 'form' && (
        <div
          className="shrink-0 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-overlay)', backdropFilter: 'blur(20px)' }}
        >
          <button
            className="w-full py-4 rounded-full font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
            style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <><Loader2 className="w-5 h-5 animate-spin" />提交中…</>
            ) : (
              <><CheckCircle className="w-5 h-5" />完成打卡</>
            )}
          </button>
        </div>
      )}

      {showShare && location && (
        <SharePoster
          location={location}
          checkType={checkType}
          note={content}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  );
}

export default function CheckinPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AuthProvider>
      <CheckinContent params={params} />
    </AuthProvider>
  );
}