import type { Metadata } from 'next';
import { getLocationById } from '@/data/locations';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  let slug = id;
  try {
    if (id.includes('%')) slug = decodeURIComponent(id);
  } catch {
    /* leave as-is */
  }
  const loc = getLocationById(slug);
  if (!loc) {
    return { title: '点位不存在 · Eason歌词足迹地图' };
  }
  const songName = loc.songs[0]?.name;
  return {
    title: `${loc.name} · ${songName ?? '歌词地标'} | Eason歌词足迹地图`,
    description: loc.description || `${loc.city}，${loc.country} - 陈奕迅《${songName ?? ''}》歌词地标，来此打卡点亮足迹。`,
    openGraph: {
      title: `${loc.name} · ${songName ?? '歌词地标'}`,
      description: loc.description,
      images: [{ url: loc.cover }],
      type: 'article',
    },
  };
}

export default function PlaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
