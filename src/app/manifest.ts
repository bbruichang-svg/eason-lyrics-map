import type { MetadataRoute } from 'next';

// Web app manifest - makes the site installable (Add to Home Screen) with a
// name, theme, and standalone display. Icons point at the code-generated
// /icon and /apple-icon routes (src/app/icon.tsx / apple-icon.tsx via
// next/og ImageResponse), so no PNG assets need to be shipped/maintained.
//
// This is the "installable" layer only - no service worker / offline cache.
// SW behavior is hard to verify without a browser and a wrong cache strategy
// can stall updates; deferred until that can be properly validated.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Eason歌词足迹打卡地图',
    short_name: 'Eason Map',
    description: '陈奕迅歌迷专属全球歌词地标互动地图 - 点亮你的城市听歌故事',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#050608',
    theme_color: '#050608',
    icons: [
      { src: '/icon', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
