'use client';

import { useState, useRef } from 'react';
import type { SongPlace, Checkin, CheckType } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { MAX_PHOTOS_PER_CHECKIN, MAX_PHOTO_SIZE_BYTES, GPS_RADIUS_LIMIT } from '@/utils/constants';
import { X, Camera, MapPin, Cloud } from 'lucide-react';

interface CheckinModalProps {
  place: SongPlace;
  canRealCheckin: boolean;
  onClose: () => void;
  onSuccess: (checkin: Checkin) => void;
}

export default function CheckinModal({
  place,
  canRealCheckin,
  onClose,
  onSuccess,
}: CheckinModalProps) {
  const [checkType, setCheckType] = useState<CheckType>(
    canRealCheckin ? 'real' : 'virtual'
  );
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getCurrentPosition = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('GPS not available'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
      });
    });
  };

  const compressImage = async (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          const MAX = 1200;
          if (width > MAX || height > MAX) {
            if (width > height) {
              height = (height / width) * MAX;
              width = MAX;
            } else {
              width = (width / height) * MAX;
              height = MAX;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) { reject(new Error('压缩失败')); return; }
              if (blob.size > MAX_PHOTO_SIZE_BYTES) {
                canvas.toBlob(
                  (b2) => {
                    if (!b2) { reject(new Error('压缩失败')); return; }
                    resolve(new File([b2], file.name, { type: 'image/jpeg' }));
                  },
                  'image/jpeg',
                  0.6
                );
              } else {
                resolve(new File([blob], file.name, { type: blob.type }));
              }
            },
            'image/webp',
            0.8
          );
        };
      };
      reader.onerror = reject;
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (photos.length + files.length > MAX_PHOTOS_PER_CHECKIN) {
      setError(`最多上传 ${MAX_PHOTOS_PER_CHECKIN} 张图片`);
      return;
    }
    const newPhotos = [...photos, ...files].slice(0, MAX_PHOTOS_PER_CHECKIN);
    setPhotos(newPhotos);
    const urls = await Promise.all(
      newPhotos.map((f) => {
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.readAsDataURL(f);
          reader.onload = () => resolve(reader.result as string);
        });
      })
    );
    setPhotoPreviewUrls(urls);
    setError(null);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        window.location.href = '/login';
        return;
      }

      let checkLat: number | null = null;
      let checkLng: number | null = null;

      if (checkType === 'real') {
        try {
          const pos = await getCurrentPosition();
          checkLat = pos.coords.latitude;
          checkLng = pos.coords.longitude;

          const R = 6371000;
          const dLat = ((place.lat - checkLat) * Math.PI) / 180;
          const dLng = ((place.lng - checkLng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((checkLat * Math.PI) / 180) *
              Math.cos((place.lat * Math.PI) / 180) *
              Math.sin(dLng / 2) ** 2;
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distance = R * c;

          if (distance > GPS_RADIUS_LIMIT) {
            setError(`距地标 ${Math.round(distance)}m，超过500m限制，请选择云打卡`);
            setSubmitting(false);
            return;
          }
        } catch {
          setError('GPS定位失败，请选择云打卡模式');
          setSubmitting(false);
          return;
        }
      }

      const photoUrls: string[] = [];
      for (const photo of photos) {
        const compressed = await compressImage(photo);
        const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('checkin-photos')
          .upload(fileName, compressed, {
            contentType: 'image/webp',
            upsert: false,
          });

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        const { data: urlData } = supabase.storage
          .from('checkin-photos')
          .getPublicUrl(uploadData.path);

        if (urlData) {
          photoUrls.push(urlData.publicUrl);
        }
      }

      const { data: checkin, error: checkinError } = await supabase
        .from('checkins')
        .insert({
          user_id: user.id,
          place_id: place.id,
          check_type: checkType,
          check_lat: checkLat,
          check_lng: checkLng,
          check_photos: photoUrls.length > 0 ? photoUrls : null,
          check_note: note || null,
        } as never)
        .select()
        .single();

      if (checkinError) {
        setError(checkinError.code === '23505' ? '你已经点亮过该地标足迹' : checkinError.message);
        setSubmitting(false);
        return;
      }

      onSuccess(checkin);
    } catch {
      setError('打卡失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'var(--bg-overlay)' }}
    >
      <div
        className="rounded-2xl shadow-xl max-w-sm w-full max-h-[90vh] overflow-y-auto"
        style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--glass-border)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between p-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
              点亮 · {place.city_name}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center transition-all hover:brightness-125"
            style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
          >
            <X size={14} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Mode selection */}
          <div>
            <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>选择打卡方式</p>
            <div className="flex gap-2">
              <button
                onClick={() => setCheckType('real')}
                disabled={!canRealCheckin}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all"
                style={{
                  background: checkType === 'real' ? 'var(--primary)' : 'var(--glass-bg)',
                  border: '1px solid',
                  borderColor: checkType === 'real' ? 'var(--primary)' : 'var(--glass-border)',
                  color: checkType === 'real' ? '#1a1512' : canRealCheckin ? 'var(--text-secondary)' : 'var(--text-muted)',
                  opacity: !canRealCheckin && checkType !== 'real' ? 0.5 : 1,
                  cursor: !canRealCheckin && checkType !== 'real' ? 'not-allowed' : 'pointer',
                }}
              >
                <MapPin size={14} />
                实地打卡
                {!canRealCheckin && <span className="text-[10px]">(超出范围)</span>}
              </button>
              <button
                onClick={() => setCheckType('virtual')}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all"
                style={{
                  background: checkType === 'virtual' ? 'var(--primary)' : 'var(--glass-bg)',
                  border: '1px solid',
                  borderColor: checkType === 'virtual' ? 'var(--primary)' : 'var(--glass-border)',
                  color: checkType === 'virtual' ? '#1a1512' : 'var(--text-secondary)',
                }}
              >
                <Cloud size={14} />
                云打卡
              </button>
            </div>
            {checkType === 'real' && (
              <p className="mt-1 text-[10px]" style={{ color: '#6b9e7a' }}>✓ 你在地标附近，可实地打卡</p>
            )}
            {checkType === 'virtual' && (
              <p className="mt-1 text-[10px]" style={{ color: '#5b8fa8' }}>☁️ 随心点亮，情怀无界</p>
            )}
          </div>

          {/* Lyric */}
          {place.lyric_text && (
            <div
              className="rounded-xl p-3"
              style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
            >
              <p className="text-xs italic text-center font-display" style={{ color: 'var(--text-secondary)' }}>
                &ldquo;{place.lyric_text}&rdquo;
              </p>
              <p className="text-[10px] text-center mt-1" style={{ color: 'var(--text-muted)' }}>
                — {place.song_title}
              </p>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              打卡随笔（选填）
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="写下此刻的感受..."
              rows={3}
              maxLength={200}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none transition-all"
              style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--glass-border)',
                color: 'var(--text-primary)',
              }}
              onFocus={(e) => { e.target.style.borderColor = 'rgba(212,184,134,0.3)'; }}
              onBlur={(e) => { e.target.style.borderColor = 'var(--glass-border)'; }}
            />
            <p className="text-[10px] text-right mt-1" style={{ color: 'var(--text-muted)' }}>
              {note.length}/200
            </p>
          </div>

          {/* Photos */}
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              上传图片（选填，最多{MAX_PHOTOS_PER_CHECKIN}张）
            </label>
            <div className="flex flex-wrap gap-2">
              {photoPreviewUrls.map((url, i) => (
                <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 本地 FileReader data URL 预览，不走 Next Image 优化 */}
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => removePhoto(i)}
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(26,21,18,0.7)' }}
                  >
                    <X size={10} style={{ color: 'var(--text-primary)' }} />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS_PER_CHECKIN && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-16 h-16 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all"
                  style={{ border: '2px dashed var(--glass-border)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(212,184,134,0.3)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--glass-border)'; }}
                >
                  <Camera size={16} style={{ color: 'var(--text-muted)' }} />
                  <span className="text-[8px]" style={{ color: 'var(--text-muted)' }}>上传</span>
                </button>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileSelect} className="hidden" />
          </div>

          {error && (
            <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(181,75,75,0.1)', color: '#b54b4b' }}>
              {error}
            </p>
          )}

          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:brightness-110 active:scale-[0.98]"
            style={{ background: 'var(--gradient-glow)', color: '#1a1512' }}
          >
            {submitting ? '提交中...' : '✨ 点亮足迹'}
          </button>
        </div>
      </div>
    </div>
  );
}