'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AuthProvider } from '@/components/AuthProvider';
import GlobeCityCard from '@/components/GlobeCityCard';
import CityIndex from '@/components/CityIndex';
import Onboarding from '@/components/Onboarding';
import PetalField from '@/components/PetalField';
import { useCheckins } from '@/hooks/useCheckins';
import { useWishlist } from '@/hooks/useWishlist';
import type { Location } from '@/data/locations';
import { LOCATIONS } from '@/data/locations';
import {
  PHASE_BLOOMING_MS,
  PHASE_FLYING_MS,
  PHASE_PETALS_MS,
  type CityPhase,
} from '@/utils/story-flow';
import { MUSIC_KINDS, type MusicKind } from '@/utils/music-kind';

// Lazy-load the 3D globe so three.js (~600KB) is split into its own chunk
// and doesn't block first paint / LCP. Shows a CSS placeholder while loading.
const Globe3D = dynamic(() => import('@/components/Globe3D'), {
  ssr: false,
  loading: () => <div className="globe-placeholder" aria-hidden="true" />,
});

const DECADES = [
  { key: '1980', label: '1980', title: "1980s", status: 'Analog echoes entering the atlas', illumination: 34, accent: 'var(--eason-local-color)' },
  { key: '1990', label: '1990', title: "1990s", status: 'Neon streets and cassette memories', illumination: 49, accent: 'var(--mv-color)' },
  { key: '2000', label: '2000', title: "2000s", status: 'Lyrics crossing oceans and stations', illumination: 64, accent: 'var(--lyric-color)' },
  { key: '2010', label: '2010', title: "2010s", status: 'Cities lit by live transmissions', illumination: 74, accent: 'var(--accent)' },
  { key: '2020', label: '2020', title: "2020s", status: 'New signals orbiting old memories', illumination: 92, accent: 'var(--checked)' },
] as const;

type DecadeKey = (typeof DECADES)[number]['key'];
type Mode = 'landing' | 'explorer';

// Wraps Globe3D so checkin/wishlist state (which need the AuthProvider context)
// can be read inside the provider tree and fed to the globe as marker state.
function ExplorerGlobe({
  selectedLocation,
  activeDecade,
  explorerActive,
  onCitySelect,
  cityPhase,
  activeGenre,
  showConcerts,
}: {
  selectedLocation?: Location | null;
  activeDecade: DecadeKey;
  explorerActive: boolean;
  onCitySelect: (location: Location) => void;
  cityPhase: CityPhase;
  activeGenre: MusicKind | null;
  showConcerts?: boolean;
}) {
  const { checkins } = useCheckins();
  const { wishlist } = useWishlist();
  const checkedIds = useMemo(() => new Set(checkins.map((c) => c.locationId)), [checkins]);
  const wishedIds = useMemo(() => new Set(wishlist), [wishlist]);

  return (
    <Globe3D
      selectedLocationId={selectedLocation?.id}
      activeDecade={activeDecade}
      explorerActive={explorerActive}
      onCityHover={() => {}}
      onCitySelect={onCitySelect}
      checkedIds={checkedIds}
      wishedIds={wishedIds}
      focusLat={selectedLocation?.lat}
      focusLng={selectedLocation?.lng}
      focusCountry={selectedLocation?.country}
      focusLocation={selectedLocation}
      cityPhase={cityPhase}
      activeGenre={activeGenre}
      showConcerts={showConcerts}
    />
  );
}

export default function HomePage() {
  const [mode, setMode] = useState<Mode>('landing');
  const [activeDecade, setActiveDecade] = useState<DecadeKey>('2010');
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [cityPhase, setCityPhase] = useState<CityPhase>('breathing');
  // Active music-kind filter from the GENRES legend (null = no filter). Click
  // a genre to isolate its markers; click again to clear.
  const [activeGenre, setActiveGenre] = useState<MusicKind | null>(null);
  // City index drawer (keyboard/AT accessible). The 3D markers can't take DOM
  // focus, so this DOM list is the keyboard path to selecting a city.
  const [cityListOpen, setCityListOpen] = useState(false);
  // Concert-tour marker layer toggle.
  const [showConcerts, setShowConcerts] = useState(false);
  const explorerActive = mode === 'explorer';
  const decade = DECADES.find((item) => item.key === activeDecade) ?? DECADES[3];

  // Story-flow timeout chain: blooming -> flying -> petals -> city. Held in a
  // ref so clearing (on close / city switch) cancels every pending step -
  // otherwise a fast re-select would race the old chain and land out of order.
  const phaseTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearPhaseTimers = () => {
    phaseTimers.current.forEach(clearTimeout);
    phaseTimers.current = [];
  };
  const advanceTo = (phase: CityPhase, delay: number) => {
    phaseTimers.current.push(setTimeout(() => setCityPhase(phase), delay));
  };

  // Begin a city's story: open the flower first (blooming), then chain the
  // rest. Re-running this on a new city resets cleanly because clearPhaseTimers
  // fires first in handleCitySelect.
  const beginCityStory = () => {
    clearPhaseTimers();
    setCityPhase('blooming');
    advanceTo('flying', PHASE_BLOOMING_MS);
    advanceTo('petals', PHASE_BLOOMING_MS + PHASE_FLYING_MS);
    advanceTo('city', PHASE_BLOOMING_MS + PHASE_FLYING_MS + PHASE_PETALS_MS);
  };

  const endCityStory = () => {
    clearPhaseTimers();
    setCityPhase('breathing');
  };

  // Shared city-selection path for both the 3D globe markers and the DOM city
  // index (keyboard/AT). Enters explorer mode, sets the selection, and starts
  // the bloom -> fly -> petals -> city story chain.
  const selectCity = (location: Location) => {
    setMode('explorer');
    setSelectedLocation(location);
    beginCityStory();
  };

  // Cancel pending phase transitions on unmount.
  useEffect(() => () => clearPhaseTimers(), []);

  const stats = useMemo(() => {
    const tracks = LOCATIONS.reduce((sum, location) => sum + location.songs.length, 0);
    const countries = new Set(LOCATIONS.map((location) => location.country)).size;
    return { cities: LOCATIONS.length, tracks, countries };
  }, []);

  const enterExplorer = () => {
    setMode('explorer');
    setSelectedLocation(null);
    endCityStory();
  };

  const returnHome = () => {
    setMode('landing');
    setSelectedLocation(null);
    endCityStory();
  };

  const changeDecade = (key: DecadeKey) => {
    setActiveDecade(key);
    setSelectedLocation(null);
    endCityStory();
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

        <ExplorerGlobe
          selectedLocation={selectedLocation}
          activeDecade={activeDecade}
          explorerActive={explorerActive}
          cityPhase={cityPhase}
          activeGenre={activeGenre}
          showConcerts={showConcerts}
          onCitySelect={selectCity}
        />

        {mode === 'landing' && (
          <section className="landing-layer pointer-events-auto absolute inset-0 z-[980]">
            <nav className="absolute left-5 right-5 top-5 z-10 flex items-center justify-between md:left-8 md:right-8 md:top-7">
              <button className="flex items-center gap-2 text-sm font-semibold text-slate-200" type="button" onClick={enterExplorer}>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--lyric-color)] shadow-[0_0_12px_rgba(var(--lyric-rgb),0.85)]" />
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
                className="rounded-full bg-white px-6 py-2 text-xs font-bold text-slate-950 transition hover:bg-[var(--primary-light)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
              >
                Launch ↗
              </button>
            </nav>

            <div className="absolute left-1/2 top-[27%] w-[min(760px,calc(100vw-2rem))] -translate-x-1/2 text-center">
              <div className="mb-7 flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.44em] text-[var(--lyric-color)]/80">
                <span className="h-8 w-px bg-[var(--lyric-color)]/80 shadow-[0_0_14px_rgba(var(--lyric-rgb),0.65)]" />
                “我来到 你的城市”
              </div>
              <h1 className="text-6xl font-black tracking-[-0.07em] leading-tight break-words text-[var(--text-primary)] drop-shadow-[0_0_42px_rgba(var(--primary-rgb),0.28)] md:text-7xl lg:text-8xl">
                Eason Map
              </h1>
              <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-slate-200/90 font-serif md:text-xl">
                Follow the lyrics, find the city -<br />
                <span className="text-[var(--text-primary)]/85">Where Eason sang，your story begins</span>
              </p>
              <div className="mt-11 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <button
                  onClick={enterExplorer}
                  className="rounded-full bg-[var(--primary)] px-9 py-3 text-sm font-bold text-slate-950 shadow-[0_0_30px_rgba(var(--lyric-rgb),0.38)] transition hover:bg-[var(--primary-light)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                >
                  Enter the World →
                </button>
                <button
                  onClick={enterExplorer}
                  className="rounded-full border border-white/15 bg-white/5 px-9 py-3 text-sm font-semibold text-slate-200 backdrop-blur transition hover:border-[var(--lyric-color)]/40 hover:bg-[var(--lyric-color)]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                >
                  Discover more ＋
                </button>
              </div>
            </div>

            <div className="absolute bottom-14 left-1/2 grid w-[min(680px,calc(100vw-2rem))] -translate-x-1/2 grid-cols-3 border-t border-[var(--text-primary)]/10 pt-8 text-center">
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
                className="hud-kicker pointer-events-auto flex min-w-0 items-center gap-2 text-slate-300/70 transition hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
              >
                <span className="shrink-0 text-slate-400">←</span>
                <span className="truncate">Back to home</span>
              </button>
              <div className="hud-title mt-3 truncate text-slate-200 md:mt-4">Eason Map</div>
              <div className="hud-subtitle mt-2 truncate text-slate-500">Global Music Explorer</div>
              <div className="mt-3 max-w-[min(440px,calc(100vw-7rem))]">
                <p className="text-xs leading-relaxed text-slate-300/80 font-display italic">
                  {decade.status}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 rounded-full overflow-hidden" style={{ background: 'rgba(247,247,247,0.1)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${decade.illumination}%`, background: decade.accent }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums font-numeric" style={{ color: 'var(--text-muted)' }}>{decade.illumination}%</span>
                </div>
              </div>
              <div className="mt-4 h-px w-full bg-gradient-to-r from-[var(--text-primary)]/25 via-slate-500/20 to-transparent" />
            </header>

            {/* City index toggle (top-right). The drawer covers this spot when
                open, so only render the toggle when closed. */}
            {!cityListOpen && (
              <button
                type="button"
                onClick={() => setCityListOpen(true)}
                className="hud-kicker pointer-events-auto absolute right-5 top-5 z-[1000] flex items-center gap-2 rounded-full border border-[var(--text-primary)]/15 bg-white/5 px-3 py-1.5 text-xs text-slate-300 backdrop-blur transition hover:border-[var(--lyric-color)]/40 hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)] md:right-7"
                aria-haspopup="dialog"
                aria-expanded={cityListOpen}
              >
                ☰ 目录
              </button>
            )}

            <CityIndex
              open={cityListOpen}
              onSelect={selectCity}
              onClose={() => setCityListOpen(false)}
            />

            {/* First-visit onboarding - only when idle (breathing), not mid
                story-flow. Client-only render (localStorage gate in the
                component) so it doesn't SSR or re-show after dismiss. */}
            {cityPhase === 'breathing' && <Onboarding />}

            {cityPhase !== 'city' && (
              <section key={cityPhase} className="absolute bottom-[130px] left-5 z-[950] hidden max-w-[340px] md:block lg:left-8 animate-fade-in">
                <p className="text-sm leading-relaxed text-slate-300/72">
                  A visual journey through global music, culture,<br />and identity.
                </p>
                <p className="mt-4 text-[10px] uppercase tracking-[0.42em] text-slate-500">
                  {cityPhase === 'breathing' && 'Click a glowing point to explore a city.'}
                  {cityPhase === 'blooming' && 'A city is blooming...'}
                  {cityPhase === 'flying' && (selectedLocation ? `Traveling to ${selectedLocation.city}...` : 'Traveling...')}
                  {cityPhase === 'petals' && 'Every city blooms with music.'}
                </p>
              </section>
            )}

            <GlobeCityCard
              location={selectedLocation}
              selected={cityPhase === 'city' && !!selectedLocation}
              onClose={() => {
                setSelectedLocation(null);
                endCityStory();
              }}
            />

            <footer className="absolute bottom-5 left-5 right-5 z-[980] md:bottom-6 md:left-7 md:right-7">
              <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
                <div className="flex items-center gap-2 text-2xl font-light tracking-[0.16em] text-slate-100 font-display md:text-3xl">
                  <button
                    type="button"
                    onClick={() => shiftDecade(-1)}
                    className="pointer-events-auto text-slate-500 transition hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                    aria-label="上一个年代"
                  >
                    ‹
                  </button>
                  <span className="font-numeric">{decade.title.replace('s', '')}<span className="text-lg text-slate-500 md:text-xl">s</span></span>
                  <button
                    type="button"
                    onClick={() => shiftDecade(1)}
                    className="pointer-events-auto text-slate-500 transition hover:text-[var(--primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                    aria-label="下一个年代"
                  >
                    ›
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.2em] text-slate-500 md:gap-x-5 md:text-xs md:tracking-[0.24em]">
                  {MUSIC_KINDS.map((kind) => {
                    const isActive = activeGenre === kind.key;
                    return (
                      <button
                        key={kind.key}
                        type="button"
                        onClick={() => setActiveGenre(isActive ? null : kind.key)}
                        aria-pressed={isActive}
                        title={isActive ? `仅显示 ${kind.label} 城市（再次点击清除）` : `仅显示 ${kind.label} 城市`}
                        className="pointer-events-auto flex items-center gap-1.5 transition opacity-60 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                        style={isActive ? { opacity: 1 } : undefined}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full transition"
                          style={{
                            background: kind.color,
                            boxShadow: isActive ? `0 0 12px ${kind.color}, 0 0 4px ${kind.color}` : `0 0 8px ${kind.color}`,
                            transform: isActive ? 'scale(1.5)' : undefined,
                          }}
                        />
                        <span style={isActive ? { color: 'var(--text-primary)' } : undefined}>{kind.label}</span>
                      </button>
                    );
                  })}
                  {/* Concert-tour layer toggle. Distinct from genre filters
                      above: this toggles a second marker layer (77 tour
                      cities) on the globe, not a filter on the lyric markers. */}
                  <button
                    type="button"
                    onClick={() => setShowConcerts((v) => !v)}
                    aria-pressed={showConcerts}
                    title={showConcerts ? '隐藏演唱会城市层（再次点击关闭）' : '显示演唱会城市层：77 个巡演城市'}
                    className="pointer-events-auto flex items-center gap-1.5 transition opacity-60 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                    style={showConcerts ? { opacity: 1 } : undefined}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full transition"
                      style={{
                        background: 'var(--concert-color)',
                        boxShadow: showConcerts ? '0 0 12px var(--concert-color), 0 0 4px var(--concert-color)' : '0 0 8px var(--concert-color)',
                        transform: showConcerts ? 'scale(1.5)' : undefined,
                      }}
                    />
                    <span style={showConcerts ? { color: 'var(--text-primary)' } : undefined}>演唱会</span>
                  </button>
                </div>
              </div>

              <div className="relative h-9">
                <div className="absolute left-0 right-0 top-3 h-px bg-slate-500/30" />
                <div className="absolute left-0 right-0 top-3 h-px bg-gradient-to-r from-transparent via-[var(--primary)]/40 to-transparent" />
                <div className="flex justify-between">
                  {DECADES.map((item) => {
                    const active = item.key === activeDecade;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => changeDecade(item.key)}
                        aria-pressed={active}
                        className="pointer-events-auto relative flex flex-col items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lyric-color)]"
                      >
                        <span
                          className="h-2 w-2 rounded-full border border-slate-400/60 bg-slate-900 transition"
                          style={active ? { background: 'var(--primary-light)', boxShadow: `0 0 18px ${item.accent}`, transform: 'scale(1.55)' } : undefined}
                        />
                        <span className={active ? 'text-[11px] tracking-widest font-numeric text-[var(--text-primary)] md:text-xs' : 'text-[11px] tracking-widest font-numeric text-slate-700 md:text-xs'}>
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
