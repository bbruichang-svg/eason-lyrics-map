import Link from 'next/link';
import { SONG_FAMILY } from '@/utils/music-kind';
import BottomNav from '@/components/BottomNav';

// Browse by song: the connection graph that powers the globe's butterflies,
// surfaced as a page. Each multi-city song is a card listing its cities
// (links to /place/[slug]). Lets users explore "where does this song reach"
// instead of only by geography. Static data (SONG_FAMILY + LOCATIONS), so this
// is a server component - prerendered at build time.

const SONG_INDEX = [...SONG_FAMILY.entries()]
  // Only families spanning >=2 cities (solo songs have no connections to show).
  .filter(([, locs]) => locs.length >= 2)
  .sort((a, b) => b[1].length - a[1].length);

export const metadata = {
  title: '歌曲地图 - Eason歌词足迹打卡地图',
  description: '按歌曲浏览陈奕迅歌词横跨的城市，一首歌串起几座城。',
};

export default function SongsPage() {
  return (
    <main className="earth-sound-page min-h-dvh w-full">
      <div className="earth-vignette" />
      <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-10 md:px-8">
        <Link
          href="/"
          className="hud-kicker inline-flex items-center gap-2 text-xs text-slate-300/70 transition hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
        >
          <span className="text-slate-400">←</span> 返回地图
        </Link>

        <header className="mt-5">
          <div className="text-[10px] uppercase tracking-[0.44em] text-[var(--lyric-color)]/80">Songs</div>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-[var(--text-primary)] font-display md:text-5xl">
            一首歌，几座城
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300/70 font-serif italic">
            每首出现在多座城市的歌，串起一段横跨世界的旅程。点城市进入地标详情。
          </p>
          <div className="mt-4 h-px w-full bg-gradient-to-r from-[var(--text-primary)]/25 via-slate-500/20 to-transparent" />
        </header>

        <div className="mt-6 space-y-3">
          {SONG_INDEX.map(([songName, locs]) => (
            <section
              key={songName}
              id={encodeURIComponent(songName)}
              className="hud-panel hud-corners animate-fade-in scroll-mt-6 rounded-xl p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="truncate text-lg text-[var(--text-primary)] font-display">
                  《{songName}》
                </h2>
                <span className="font-numeric shrink-0 text-xs text-slate-500">
                  {locs.length} 城
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {locs.map((loc) => (
                  <Link
                    key={loc.id}
                    href={`/place/${loc.id}`}
                    className="group flex items-center gap-2 rounded-full border border-[var(--text-primary)]/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 transition hover:border-[var(--lyric-color)]/45 hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: 'var(--accent)', boxShadow: '0 0 6px var(--accent)' }}
                    />
                    {loc.city}
                    <span className="text-slate-500 group-hover:text-[var(--lyric-color)]/70">·</span>
                    <span className="text-slate-500">{loc.name}</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>

        {SONG_INDEX.length === 0 && (
          <p className="mt-10 text-center text-sm text-slate-500">暂无跨城市的歌曲数据。</p>
        )}
      </div>

      <BottomNav />
    </main>
  );
}
