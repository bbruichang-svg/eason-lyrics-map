import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // 确保 TailwindCSS 等 Node.js 模块不被错误打包
  serverExternalPackages: ['tailwindcss', 'jiti', 'fast-glob'],
};

export default nextConfig;