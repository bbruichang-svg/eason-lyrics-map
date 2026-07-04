'use client';

import { useMemo, useState } from 'react';
import { AuthProvider } from '@/components/AuthProvider';
import Globe3D from '@/components/Globe3D';
import GlobeCityCard from '@/components/GlobeCityCard';
import PetalField from '@/components/PetalField';
import type { Location } from '@/data/locations';
import { LOCATIONS } from '@/data/locations';

const GENRES = [
  ['LYRIC', '#d8902f'],
  ['LIVE', '#b94339'],
  ['MV', '#d46a87'],
  ['HOME', '#d3b84f'],
  ['MEMORY', '#8e6aa8'],
];

const DECADES = [
  { key: '1980', label: '1980', title: "1980s", status: 'Analog echoes entering the atlas', illumination: 34, accent: '#8e6aa8' },
  { key: '1990', label: '1990', title: "1990s", status: 'Neon streets and cassette memories', illumination: 49, accent: '#d46a87' },
  { key: '2000', label: '2000', title: "2000s", status: 'Lyrics crossing oceans and stations', illumination: 64, accent: '#d8902f' },
  { key: '2010', label: '2010', title: "2010s", status: 'Cities lit by live transmissions', illumination: 74, accent: '#66747c' },
  { key: '2020', label: '2020', title: "2020s", status: 'New signals orbiting old memories', illumination: 92, accent: '#d3b84f' },
] as const;

type DecadeKey = (typeof DECADES)[number]['key'];
type Mode = 'landing' | 'explorer';

export default function HomePage() {
  const [mode, setMode] = useState<Mode>('landing');
  const [activeDecade, setActiveDecade] = useState<DecadeKey>('2010');
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const explorerActive = mode === 'explorer';
  const decade = DECADES.find((item) => item.key === activeDecade) ?? DECADES[3];

  const stats = useMemo(() => {
    const tracks = LOCATIONS.reduce((sum, location) => sum + location.songs.length, 0);
    const countries = new Set(LOCATIONS.map((location) => location.country)).size;
    return { cities: LOCATIONS.length, tracks, countries };
  }, []);

  const enterExplorer = () => {
    setMode('explorer');
    setSelectedLocation(null);
  };

  const returnHome = () => {
    setMode('landing');
    setSelectedLocation(null);
  };

  const changeDecade = (key: DecadeKey) => {
    setActiveDecade(key);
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
        <PetalField mode={mode} />

        <Globe3D
          selectedLocationId={selectedLocation?.id}
          activeDecade={activeDecade}
          explorerActive={explorerActive}
          onCityHover={() => {}}
          onCitySelect={(location) => {
            setMode('explorer');
            setSelectedLocation(location);
          }}
        />

        {mode === 'landing' && (
          <section className="landing-layer pointer-events-auto absolute inset-0 z-[980]">
            <nav className="absolute left-5 right-5 top-5 z-10 flex items-center justify-between md:left-8 md:right-8 md:top-7">
              <button className="flex items-center gap-2 text-sm font-semibold text-slate-200" type="button" onClick={enterExplorer}>
                <span className="h-1.5 w-1.5 rounded-full bg-[#d8902f] shadow-[0_0_12px_rgba(216,144,47,0.85)]" />
                Eason Map
              </button>
              <div className="hidden items-center gap-10 text-xs text-slate-400 md:flex">
                <span>Home</span>
                <span>Features</span>
                <span>About</span>
                <span>Contact</span>
              </div>
              <button
                onClick={enterExplorer}
                className="rounded-full bg-white px-6 py-2 text-xs font-bold text-slate-950 transition hover:bg-[#fff6e6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
              >
                Launch ↗
              </button>
            </nav>

            <div className="absolute left-1/2 top-[27%] w-[min(760px,calc(100vw-2rem))] -translate-x-1/2 text-center">
              <div className="mb-7 flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.44em] text-[#d8902f]/80">
                <span className="h-8 w-px bg-[#d8902f]/80 shadow-[0_0_14px_rgba(216,144,47,0.65)]" />
                “我来到 你的城市”
              </div>
              <h1 className="text-6xl font-black tracking-[-0.07em] text-[#eee7d9] drop-shadow-[0_0_42px_rgba(232,223,207,0.28)] md:text-7xl lg:text-8xl">
                Eason Map
              </h1>
              <p className="mx-auto mt-8 max-w-xl text-lg italic leading-relaxed text-slate-200/90 font-display md:text-xl">
                Follow the lyrics, find the city —<br />
                <span className="text-[#eee7d9]/85">Where Eason sang，your story begins</span>
              </p>
              <div className="mt-11 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <button
                  onClick={enterExplorer}
                  className="rounded-full bg-[#e8dfcf] px-9 py-3 text-sm font-bold text-slate-950 shadow-[0_0_30px_rgba(216,144,47,0.38)] transition hover:bg-[#fff6e6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
                >
                  Enter the World →
                </button>
                <button
                  onClick={enterExplorer}
                  className="rounded-full border border-white/15 bg-white/5 px-9 py-3 text-sm font-semibold text-slate-200 backdrop-blur transition hover:border-[#d8902f]/40 hover:bg-[#d8902f]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
                >
                  Discover more ＋
                </button>
              </div>
            </div>

            <div className="absolute bottom-14 left-1/2 grid w-[min(680px,calc(100vw-2rem))] -translate-x-1/2 grid-cols-3 border-t border-[#eee7d9]/10 pt-8 text-center">
              <div>
                <div className="text-3xl font-bold text-slate-100">{stats.cities}</div>
                <div className="mt-2 text-[10px] uppercase tracking-[0.38em] text-slate-500">Cities</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-slate-100">{stats.tracks}</div>
                <div className="mt-2 text-[10px] uppercase tracking-[0.38em] text-slate-500">Tracks</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-slate-100">{stats.countries} Nations</div>
                <div className="mt-2 text-[10px] uppercase tracking-[0.38em] text-slate-500">Region</div>
              </div>
            </div>
          </section>
        )}

        {mode === 'explorer' && (
          <section className="explorer-layer pointer-events-none absolute inset-0 z-[990]">
            <header className="earth-title-block absolute left-5 top-5 z-[1000] w-[min(520px,calc(100vw-7rem))] md:left-8 md:top-6">
              <button
                onClick={returnHome}
                className="hud-kicker pointer-events-auto flex min-w-0 items-center gap-2 text-slate-300/70 transition hover:text-[#e8dfcf] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
              >
                <span className="shrink-0 text-slate-400">←</span>
                <span className="truncate">Back to home</span>
              </button>
              <div className="hud-title mt-3 truncate text-slate-200 md:mt-4">Eason Map</div>
              <div className="hud-subtitle mt-2 truncate text-slate-500">Global Music Explorer</div>
              <div className="mt-4 h-px w-full bg-gradient-to-r from-[#eee7d9]/25 via-slate-500/20 to-transparent" />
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

            {!selectedLocation && (
              <section className="absolute bottom-[130px] left-5 z-[950] hidden max-w-[340px] md:block lg:left-8">
                <p className="text-sm leading-relaxed text-slate-300/72">
                  A visual journey through global music, culture,<br />and identity.
                </p>
                <p className="mt-4 text-[10px] uppercase tracking-[0.42em] text-slate-500">
                  Click a glowing point to explore a city.
                </p>
              </section>
            )}

            <GlobeCityCard
              location={selectedLocation}
              selected={!!selectedLocation}
              onClose={() => {
                setSelectedLocation(null);
                          }}
            />

            <footer className="absolute bottom-5 left-5 right-5 z-[980] md:bottom-6 md:left-7 md:right-7">
              <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
                <div className="flex items-center gap-2 text-2xl font-light tracking-[0.16em] text-slate-100 font-display md:text-3xl">
                  <button
                    type="button"
                    onClick={() => shiftDecade(-1)}
                    className="pointer-events-auto text-slate-500 transition hover:text-[#e8dfcf] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
                    aria-label="上一个年代"
                  >
                    ‹
                  </button>
                  <span>{decade.title.replace('s', '')}<span className="text-lg text-slate-500 md:text-xl">s</span></span>
                  <button
                    type="button"
                    onClick={() => shiftDecade(1)}
                    className="pointer-events-auto text-slate-500 transition hover:text-[#e8dfcf] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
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
                <div className="absolute left-0 right-0 top-3 h-px bg-gradient-to-r from-transparent via-[#e8dfcf]/40 to-transparent" />
                <div className="flex justify-between">
                  {DECADES.map((item) => {
                    const active = item.key === activeDecade;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => changeDecade(item.key)}
                        aria-pressed={active}
                        className="pointer-events-auto relative flex flex-col items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8902f]"
                      >
                        <span
                          className="h-2 w-2 rounded-full border border-slate-400/60 bg-slate-900 transition"
                          style={active ? { background: '#dffcff', boxShadow: `0 0 18px ${item.accent}`, transform: 'scale(1.55)' } : undefined}
                        />
                        <span className={active ? 'text-[9px] tracking-widest text-[#eee7d9] md:text-[10px]' : 'text-[9px] tracking-widest text-slate-700 md:text-[10px]'}>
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
