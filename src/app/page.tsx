'use client';

import { useMemo, useState } from 'react';
import { AuthProvider } from '@/components/AuthProvider';
import Globe3D from '@/components/Globe3D';
import GlobeCityCard from '@/components/GlobeCityCard';
import type { Location } from '@/data/locations';
import { LOCATIONS } from '@/data/locations';

const GENRES = [
  ['LYRIC', '#f59e0b'],
  ['LIVE', '#ef4444'],
  ['MV', '#ec4899'],
  ['HOME', '#38bdf8'],
  ['MEMORY', '#8b5cf6'],
];

const DECADES = [
  { key: '1980', label: '1980', title: "1980s", status: 'Analog echoes entering the atlas', illumination: 34, accent: '#8b5cf6' },
  { key: '1990', label: '1990', title: "1990s", status: 'Neon streets and cassette memories', illumination: 49, accent: '#ec4899' },
  { key: '2000', label: '2000', title: "2000s", status: 'Lyrics crossing oceans and stations', illumination: 64, accent: '#f59e0b' },
  { key: '2010', label: '2010', title: "2010s", status: 'Cities lit by live transmissions', illumination: 74, accent: '#38bdf8' },
  { key: '2020', label: '2020', title: "2020s", status: 'New signals orbiting old memories', illumination: 92, accent: '#10b981' },
] as const;

type DecadeKey = (typeof DECADES)[number]['key'];
type Mode = 'landing' | 'explorer';

export default function HomePage() {
  const [mode, setMode] = useState<Mode>('landing');
  const [activeDecade, setActiveDecade] = useState<DecadeKey>('2010');
  const [hoveredLocation, setHoveredLocation] = useState<Location | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const activeLocation = selectedLocation ?? hoveredLocation;
  const selected = !!selectedLocation;
  const explorerActive = mode === 'explorer';
  const decade = DECADES.find((item) => item.key === activeDecade) ?? DECADES[3];

  const stats = useMemo(() => {
    const tracks = LOCATIONS.reduce((sum, location) => sum + location.songs.length, 0);
    const countries = new Set(LOCATIONS.map((location) => location.country)).size;
    return { cities: LOCATIONS.length, tracks, countries };
  }, []);

  const enterExplorer = () => {
    setMode('explorer');
    setHoveredLocation(null);
    setSelectedLocation(null);
  };

  const returnHome = () => {
    setMode('landing');
    setHoveredLocation(null);
    setSelectedLocation(null);
  };

  const changeDecade = (key: DecadeKey) => {
    setActiveDecade(key);
    setHoveredLocation(null);
    setSelectedLocation(null);
  };

  const shiftDecade = (direction: -1 | 1) => {
    const index = DECADES.findIndex((item) => item.key === activeDecade);
    const next = (index + direction + DECADES.length) % DECADES.length;
    changeDecade(DECADES[next].key);
  };

  return (
    <AuthProvider>
      <main className={`earth-sound-page h-dvh min-h-screen w-screen overflow-hidden ${explorerActive ? 'is-explorer' : 'is-landing'}`}>
        <div className="earth-vignette" />
        <div className="earth-scanline" />
        <div className="earth-frame" />

        <Globe3D
          selectedLocationId={selectedLocation?.id}
          activeDecade={activeDecade}
          explorerActive={explorerActive}
          onCityHover={setHoveredLocation}
          onCitySelect={(location) => {
            setMode('explorer');
            setSelectedLocation(location);
          }}
        />

        {mode === 'landing' && (
        <section className="landing-layer pointer-events-none absolute inset-0 z-[980]">
          <nav className="pointer-events-auto absolute left-5 right-5 top-5 z-10 flex items-center justify-between md:left-8 md:right-8 md:top-7">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.9)]" />
              Eason Sound
            </div>
            <div className="hidden items-center gap-10 text-xs text-slate-400 md:flex">
              <span>Home</span>
              <span>Features</span>
              <span>About</span>
              <span>Contact</span>
            </div>
            <button
              onClick={enterExplorer}
              className="rounded-full bg-white px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              Launch ↗
            </button>
          </nav>

          <div className="absolute left-1/2 top-[26%] w-[min(720px,calc(100vw-2rem))] -translate-x-1/2 text-center md:top-[28%]">
            <div className="mb-6 flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.42em] text-sky-300/80">
              <span className="h-8 w-px bg-sky-300/70 shadow-[0_0_14px_rgba(56,189,248,0.8)]" />
              01 · A Lyric Atlas
            </div>
            <h1 className="text-5xl font-black tracking-[-0.06em] text-sky-300 drop-shadow-[0_0_36px_rgba(56,189,248,0.45)] md:text-7xl">
              Eason Sound
            </h1>
            <p className="mx-auto mt-7 max-w-xl text-lg italic leading-relaxed text-slate-300/85 font-display md:text-xl">
              Spin the globe, follow the lyric —<br />
              <span className="text-sky-300/85">every city keeps an echo waiting to be heard.</span>
            </p>
            <div className="pointer-events-auto mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <button
                onClick={enterExplorer}
                className="rounded-full bg-cyan-300 px-8 py-3 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(56,189,248,0.35)] transition hover:bg-cyan-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-100"
              >
                Enter the World →
              </button>
              <button
                onClick={enterExplorer}
                className="rounded-full border border-white/15 bg-white/5 px-8 py-3 text-sm font-semibold text-slate-200 backdrop-blur transition hover:border-sky-300/35 hover:bg-sky-300/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                Discover more ＋
              </button>
            </div>
          </div>

          <div className="absolute bottom-16 left-1/2 grid w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 grid-cols-3 border-t border-sky-300/10 pt-8 text-center">
            <div>
              <div className="text-2xl font-bold text-slate-100 md:text-3xl">{stats.cities}</div>
              <div className="mt-2 text-[10px] uppercase tracking-[0.35em] text-slate-500">Cities</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-100 md:text-3xl">{stats.tracks}</div>
              <div className="mt-2 text-[10px] uppercase tracking-[0.35em] text-slate-500">Tracks</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-100 md:text-3xl">{stats.countries}</div>
              <div className="mt-2 text-[10px] uppercase tracking-[0.35em] text-slate-500">Regions</div>
            </div>
          </div>
        </section>
        )}

        {mode === 'explorer' && (
        <section className="explorer-layer pointer-events-none absolute inset-0 z-[990]">
          <header className="earth-title-block absolute left-5 top-5 z-[1000] w-[min(520px,calc(100vw-7rem))] md:left-8 md:top-6">
            <button
              onClick={returnHome}
              className="hud-kicker pointer-events-auto flex min-w-0 items-center gap-2 text-slate-300/70 transition hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <span className="shrink-0 text-slate-400">←</span>
              <span className="truncate">Back to home</span>
            </button>
            <div className="hud-title mt-3 truncate text-slate-200 md:mt-4">Eason Sound</div>
            <div className="hud-subtitle mt-2 truncate text-slate-500">Global Music Explorer</div>
            <div className="mt-4 h-px w-full bg-gradient-to-r from-sky-300/30 via-slate-500/20 to-transparent" />
          </header>

          <div className="absolute right-5 top-5 z-[1000] flex items-start gap-3 md:right-7 md:gap-4">
            <div className="hidden items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-slate-400/80 sm:flex">
              <span className="h-2.5 w-2.5 border border-slate-500/70" />
              AI Explore
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-xl font-semibold text-white shadow-[0_0_28px_rgba(255,255,255,0.12)] backdrop-blur-xl md:h-16 md:w-16 md:text-3xl">
              2/7
            </div>
          </div>

          <section className="absolute bottom-[130px] left-5 z-[950] hidden max-w-[340px] md:block lg:left-8">
            <p className="text-sm leading-relaxed text-slate-300/72">
              A visual journey through Eason lyrics, cities, culture, and memory.
            </p>
            <p className="mt-4 text-[10px] uppercase tracking-[0.42em] text-slate-500">
              Hover to preview · Click to lock a lyric city.
            </p>
          </section>

          <div className="hud-panel hud-corners absolute left-5 right-5 top-[78px] z-[960] p-3 md:hidden">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="hud-label truncate text-slate-500">{decade.title} signal</div>
                <div className="mt-1 truncate text-xs text-slate-200">
                  {activeLocation ? `${activeLocation.city} · ${activeLocation.name}` : decade.status}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-lg font-semibold text-sky-100">{activeLocation?.songs.length ?? stats.tracks}</div>
                <div className="hud-label text-slate-500">Tracks</div>
              </div>
            </div>
          </div>

          <aside className="hud-panel hud-corners absolute right-5 top-[48%] z-[960] hidden w-[270px] -translate-y-[28%] p-4 md:block xl:right-8 xl:w-[300px] xl:p-5">
            <div className="hud-kicker flex min-w-0 items-center gap-2 text-sky-200/80">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.9)]" />
              <span className="truncate">{selected ? 'Selected · Live' : 'Epoch · Live'}</span>
            </div>
            <div className="mt-4 flex min-w-0 items-end gap-3">
              <div className="hud-decade shrink-0 drop-shadow-[0_0_18px_rgba(56,189,248,0.65)]" style={{ color: decade.accent }}>
                {decade.title.replace('s', '')}<span className="hud-decade-suffix">s</span>
              </div>
              <div className="hud-label pb-1 text-slate-500">Decade</div>
            </div>

            <div className="mt-5 hud-label text-slate-400">Illumination</div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-700/50">
              <div
                className="h-full rounded-full shadow-[0_0_14px_rgba(56,189,248,0.8)] transition-all duration-300"
                style={{ width: `${activeLocation ? 92 : decade.illumination}%`, background: decade.accent }}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-5">
              <div className="min-w-0">
                <div className="hud-label truncate text-slate-500">Cities lit</div>
                <div className="mt-2 truncate text-2xl font-semibold tracking-wide text-white">{activeLocation ? 1 : stats.cities}</div>
              </div>
              <div className="min-w-0">
                <div className="hud-label truncate text-slate-500">Tracks</div>
                <div className="mt-2 truncate text-2xl font-semibold tracking-wide text-white">{activeLocation?.songs.length ?? stats.tracks}</div>
              </div>
            </div>

            <div className="mt-5 border-t border-sky-300/10 pt-4">
              <div className="hud-label truncate text-slate-500">Current signal</div>
              <div className="mt-2 truncate text-sm leading-relaxed text-slate-300" title={activeLocation ? `${activeLocation.city} · ${activeLocation.name}` : decade.status}>
                {activeLocation ? `${activeLocation.city} · ${activeLocation.name}` : decade.status}
              </div>
            </div>
          </aside>

          <GlobeCityCard
            location={selectedLocation}
            selected={!!selectedLocation}
            onClose={() => {
              setSelectedLocation(null);
              setHoveredLocation(null);
            }}
          />

          <footer className="absolute bottom-5 left-5 right-5 z-[980] md:bottom-6 md:left-7 md:right-7">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
              <div className="flex items-center gap-2 text-2xl font-light tracking-[0.16em] text-slate-100 font-display md:text-3xl">
                <button
                  type="button"
                  onClick={() => shiftDecade(-1)}
                  className="pointer-events-auto text-slate-500 transition hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  aria-label="上一个年代"
                >
                  ‹
                </button>
                <span>{decade.title.replace('s', '')}<span className="text-lg text-slate-500 md:text-xl">s</span></span>
                <button
                  type="button"
                  onClick={() => shiftDecade(1)}
                  className="pointer-events-auto text-slate-500 transition hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  aria-label="下一个年代"
                >
                  ›
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[8px] uppercase tracking-[0.2em] text-slate-500 md:gap-x-5 md:text-[9px] md:tracking-[0.24em]">
                {GENRES.map(([label, color]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative h-9">
              <div className="absolute left-0 right-0 top-3 h-px bg-slate-500/30" />
              <div className="absolute left-0 right-0 top-3 h-px bg-gradient-to-r from-transparent via-sky-300/50 to-transparent" />
              <div className="flex justify-between">
                {DECADES.map((item) => {
                  const active = item.key === activeDecade;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => changeDecade(item.key)}
                      aria-pressed={active}
                      className="pointer-events-auto relative flex flex-col items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                    >
                      <span
                        className="h-2 w-2 rounded-full border border-slate-400/60 bg-slate-900 transition"
                        style={active ? { background: '#dffcff', boxShadow: `0 0 18px ${item.accent}`, transform: 'scale(1.55)' } : undefined}
                      />
                      <span className={active ? 'text-[9px] tracking-widest text-sky-100 md:text-[10px]' : 'text-[9px] tracking-widest text-slate-700 md:text-[10px]'}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </footer>
        </section>
        )}
      </main>
    </AuthProvider>
  );
}
