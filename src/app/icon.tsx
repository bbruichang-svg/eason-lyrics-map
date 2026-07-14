import { ImageResponse } from 'next/og';

// App icon, generated at request time (and cached at build for static) via
// next/og ImageResponse - no PNG asset to ship or regenerate when the palette
// changes. Renders the night/cyan globe mark on the app background so it
// matches the installed look.
export const size = { width: 512, height: 512 };
export const contentType = 'image/png';
export const alt = 'Eason Map';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 50% 45%, #0a0d12 0%, #050608 70%)',
          fontSize: 280,
        }}
      >
        {/* Concentric globe rings in the app accent cyan, evoking the 3D
            earth + atmosphere. */}
        <div
          style={{
            width: 280,
            height: 280,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at 50% 50%, rgba(68,232,255,0.18), rgba(68,232,255,0.04) 60%, transparent 72%)',
            border: '3px solid rgba(68,232,255,0.55)',
            boxShadow: '0 0 40px rgba(68,232,255,0.35) inset',
          }}
        >
          <span style={{ fontSize: 150, lineHeight: 1 }}>🎵</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
