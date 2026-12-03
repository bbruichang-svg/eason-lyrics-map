import { ImageResponse } from 'next/og';

// Apple touch icon (180x180, no transparency - iOS fills alpha with black).
// Same mark as /icon but square-filled so it reads well on the iOS home
// screen where rounded corners + opaque bg are applied by the OS.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export const alt = 'Eason Map';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#050608',
          fontSize: 100,
        }}
      >
        <div
          style={{
            width: 110,
            height: 110,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at 50% 50%, rgba(68,232,255,0.18), rgba(68,232,255,0.04) 60%, transparent 72%)',
            border: '2px solid rgba(68,232,255,0.6)',
          }}
        >
          <span style={{ fontSize: 56, lineHeight: 1 }}>🎵</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
