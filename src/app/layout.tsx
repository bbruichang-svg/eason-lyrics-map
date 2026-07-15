import type { Metadata, Viewport } from 'next';
import { Orbitron, Inter, Oxanium, Cormorant_Garamond } from 'next/font/google';
import { ToastProvider } from '@/components/ToastProvider';
import './globals.css';

// Self-hosted via next/font (zero CLS, no Google Fonts network at runtime).
// Each exposes a CSS variable consumed by globals.css. CJK falls back to
// system fonts (PingFang SC / Noto Sans SC) - these latin-only families
// aren't loaded for Chinese to keep the bundle small.
const orbitron = Orbitron({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-orbitron',
  display: 'swap',
});
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const oxanium = Oxanium({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-oxanium',
  display: 'swap',
});
const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Eason歌词足迹打卡地图',
  description: '陈奕迅歌迷专属全球歌词地标互动地图 - 实地GPS打卡/云打卡点亮足迹，留存城市听歌故事',
  keywords: ['陈奕迅', 'Eason', '歌词地图', '打卡', '歌迷', '足迹地图'],
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Eason Map',
  },
  openGraph: {
    title: 'Eason歌词足迹打卡地图',
    description: '点亮你的Eason足迹，收藏城市的听歌故事',
    type: 'website',
  },
};

// themeColor + viewport-fit cover live here (Next 14+ moved them out of
// metadata into the Viewport export). cover handles notched displays.
export const viewport: Viewport = {
  themeColor: '#050608',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${orbitron.variable} ${inter.variable} ${oxanium.variable} ${cormorant.variable} h-full`}>
      <body className="min-h-full antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
