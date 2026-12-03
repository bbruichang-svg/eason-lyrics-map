import Link from 'next/link';
import BottomNav from '@/components/BottomNav';
import {
  CONCERT_MILESTONES,
  CONCERT_STATS,
} from '@/data/concerts';
import ConcertExplorer from './ConcertExplorer';

// Concert-tour timeline page. Surfaces the second dataset (77 tour cities /
// 414 shows) that's also rendered on the globe as the concert-marker layer.
// Server component: renders header + milestones (static, prerendered at build
// time). The Tours/Cities lists below are delegated to ConcertExplorer, a
// client component, because they support decade + tour filtering.

const MILESTONE_COLOR = 'var(--concert-color)';

export const metadata = {
  title: '演唱会足迹 - Eason歌词足迹打卡地图',
  description: '陈奕迅演唱会巡演时间线：77 城、414 场、12 轮巡演，第 100/200/300/400/474 场里程碑。',
};

export default function ConcertsPage() {
  const milestones = [...CONCERT_MILESTONES].sort((a, b) => a.number - b.number);
  const yearSpan = `${CONCERT_STATS.yearRange[0]}–${CONCERT_STATS.yearRange[1]}`;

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
          <div className="text-[10px] uppercase tracking-[0.44em]" style={{ color: 'var(--concert-color)' }}>
            Concerts
          </div>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-[var(--text-primary)] font-display md:text-5xl">
            二十六年，一路巡回
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300/70 font-serif italic">
            从 1999 红磡到 2025 澳门银河，{CONCERT_STATS.totalShows} 场演出落在 {CONCERT_STATS.cities} 座城。点亮地图上的「演唱会」层即可看见全部站点。
          </p>

          <div className="mt-5 grid grid-cols-4 gap-3 text-center">
            {[
              { value: CONCERT_STATS.totalShows, label: '场' },
              { value: CONCERT_STATS.cities, label: '城' },
              { value: CONCERT_STATS.tours, label: '巡演' },
              { value: yearSpan, label: '年份' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="hud-panel hud-corners rounded-lg px-2 py-3"
              >
                <div className="font-numeric text-xl text-[var(--text-primary)] md:text-2xl">{stat.value}</div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-slate-500">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 h-px w-full bg-gradient-to-r from-[var(--text-primary)]/25 via-slate-500/20 to-transparent" />
        </header>

        {/* Milestones: 100 / 200 / 300 / 400 / 474. Vertical timeline with the
            concert-color accent and tour + venue context. */}
        <section className="mt-8">
          <h2 className="text-[10px] uppercase tracking-[0.44em] text-slate-500">里程碑 · Milestones</h2>
          <ol className="mt-4 space-y-3">
            {milestones.map((m) => (
              <li
                key={m.number}
                className="hud-panel hud-corners animate-fade-in rounded-xl p-4"
              >
                <div className="flex items-baseline gap-4">
                  <div
                    className="font-numeric text-3xl font-bold leading-none md:text-4xl"
                    style={{ color: MILESTONE_COLOR, textShadow: '0 0 24px rgba(255,131,90,0.4)' }}
                  >
                    {m.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="truncate text-sm text-[var(--text-primary)] font-display">
                        {m.city} · {m.venue}
                      </div>
                      <div className="font-numeric text-xs text-slate-500">{m.date}</div>
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-400">{m.tour}</div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Tours + Cities lists with decade/tour filtering. Client component
            because the filters need interactivity; everything above is static. */}
        <ConcertExplorer />
      </div>

      <BottomNav />
    </main>
  );
}
