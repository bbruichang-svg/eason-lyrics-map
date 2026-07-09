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
    return { title: '打卡 · Eason歌词足迹地图' };
  }
  return {
    title: `打卡 · ${loc.name} | Eason歌词足迹地图`,
    description: `在${loc.name}（${loc.city}，${loc.country}）打卡，点亮你的Eason歌词足迹。`,
  };
}

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return children;
}
