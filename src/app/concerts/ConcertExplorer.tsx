'use client';

import { useMemo, useState } from 'react';
import { CONCERT_CITIES, CONCERT_STATS, CONCERT_TOURS, type ConcertCity } from '@/data/concerts';

// Decade chips + tour <select> filter the Tours and Cities lists. The page
// above (milestones, stats, header) stays server-rendered; only the
// filterable lists need interactivity, so they're isolated here.

const MILESTONE_COLOR = 'var(--concert-color)';

// Decades that actually contain shows. Eason's first show was 1999, so 1980s
// is omitted (no data to show — would render an empty list).
const DECADES = ['1990', '2000', '2010', '2020'] as const;
type DecadeFilter = (typeof DECADES)[number] | 'all';

function parseYear(dateStr: string): number {
  return Number.parseInt(dateStr.split('/')[0], 10) || 0;
}

// Tour years strings come in two shapes: "1999" or "2007-2009". Pull the
// start year (and end if present) so we can decide decade overlap.
function tourYearRange(years: string): [number, number] {
  const parts = years.split('-');
  const start = Number.parseInt(parts[0], 10) || 0;
  const end = parts[1] ? Number.parseInt(parts[1], 10) : start;
  return [start, end || start];
}

function tourActiveInDecade(tour: { years: string }, decadeYear: number): boolean {
  const [start, end] = tourYearRange(tour.years);
  // A tour spans a decade if its [start, end] overlaps [decadeYear, decadeYear+9].
  return start <= decadeYear + 9 && end >= decadeYear;
}

function cityActiveInDecade(city: ConcertCity, decadeYear: number): boolean {
  return city.decadesActive.includes(decadeYear);
}

export default function ConcertExplorer() {
  const [decade, setDecade] = useState<DecadeFilter>('all');
  const [tour, setTour] = useState<string>('all');

  const decadeYear = decade === 'all' ? null : Number(decade);

  const filteredCities = useMemo(() => {
    return [...CONCERT_CITIES]
      .filter((c) => !decadeYear || cityActiveInDecade(c, decadeYear))
      .filter((c) => tour === 'all' || c.tours.includes(tour))
      .sort((a, b) => b.shows - a.shows);
  }, [decadeYear, tour]);

  const filteredTours = useMemo(() => {
    return [...CONCERT_TOURS]
      .filter((t) => !decadeYear || tourActiveInDecade(t, decadeYear))
      .sort((a, b) => b.shows - a.shows);
  }, [decadeYear]);

  // Sorted tour list for the <select>. Stable order by show count desc.
  const tourOptions = useMemo(
    () => [...CONCERT_TOURS].sort((a, b) => b.shows - a.shows),
    [],
  );

  const hasCityFilter = decade !== 'all' || tour !== 'all';

  return (
    <>
      {/* Filters */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.3em] text-slate-500">年代</span>
          <FilterChip active={decade === 'all'} onClick={() => setDecade('all')}>全部</FilterChip>
          {DECADES.map((d) => (
            <FilterChip key={d} active={decade === d} onClick={() => setDecade(d)}>
              {d}s
            </FilterChip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className="text-[10px] uppercase tracking-[0.3em] text-slate-500">巡演</span>
          <select
            value={tour}
            onChange={(e) => setTour(e.target.value)}
            className="hud-panel rounded-md px-2 py-1 text-xs text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--concert-color)]"
            style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
          >
            <option value="all">全部巡演</option>
            {tourOptions.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name} ({t.shows} 场)
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Tours ranked by show count. The bar length mirrors each tour's
          share of total shows. */}
      <section className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[10px] uppercase tracking-[0.44em] text-slate-500">巡演 · Tours</h2>
          <span className="font-numeric text-[10px] text-slate-600">{filteredTours.length} / {CONCERT_TOURS.length}</span>
        </div>
        {filteredTours.length === 0 ? (
          <EmptyHint text="该年代暂无巡演记录" />
        ) : (
          <ul className="mt-4 space-y-2">
            {filteredTours.map((t) => {
              const pct = (t.shows / CONCERT_STATS.totalShows) * 100;
              return (
                <li key={t.name} className="hud-panel animate-fade-in rounded-lg p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm text-slate-200">{t.name}</span>
                    <span className="font-numeric shrink-0 text-xs text-slate-500">
                      {t.years} · {t.shows} 场 · {t.cities} 城
                    </span>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full" style={{ background: 'rgba(247,247,247,0.08)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: MILESTONE_COLOR, boxShadow: '0 0 8px rgba(255,131,90,0.55)' }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Cities ranked by show count. The top entry (香港, 97 shows) is the
          de facto "home court" - flagged separately to break the visual
          monotony of a long ranked list. */}
      <section className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[10px] uppercase tracking-[0.44em] text-slate-500">城市 · Cities</h2>
          <span className="font-numeric text-[10px] text-slate-600">{filteredCities.length} / {CONCERT_CITIES.length}</span>
        </div>
        {filteredCities.length === 0 ? (
          <EmptyHint text="当前筛选条件下没有城市" />
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filteredCities.map((c, idx) => (
              <li
                key={c.id}
                className="hud-panel animate-fade-in flex items-center gap-3 rounded-lg p-3"
              >
                <span
                  className="font-numeric w-6 shrink-0 text-right text-xs"
                  // Rank 1 stays gold even under filter — it's the all-time
                  // home-court label, not the filtered-list top entry.
                  style={{ color: c.city === '香港' ? MILESTONE_COLOR : 'var(--text-muted)' }}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-slate-200">
                      {c.city}
                      {c.city === '香港' && (
                        <span
                          className="ml-2 rounded-full px-1.5 py-0.5 text-[9px] uppercase tracking-[0.2em]"
                          style={{ background: 'rgba(255,131,90,0.15)', color: MILESTONE_COLOR }}
                        >
                          Home Court
                        </span>
                      )}
                    </span>
                    <span className="font-numeric shrink-0 text-xs text-slate-400">{c.shows} 场</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {c.country} · {parseYear(c.firstShow)}–{parseYear(c.lastShow)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {hasCityFilter && (
        <button
          onClick={() => { setDecade('all'); setTour('all'); }}
          className="mt-6 text-xs text-slate-400 underline-offset-4 transition hover:text-[var(--concert-color)] hover:underline"
        >
          清除筛选
        </button>
      )}
    </>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-full px-3 py-1 text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--concert-color)]"
      style={{
        background: active ? 'rgba(255,131,90,0.15)' : 'transparent',
        border: `1px solid ${active ? 'rgba(255,131,90,0.5)' : 'var(--glass-border)'}`,
        color: active ? MILESTONE_COLOR : 'var(--text-muted)',
      }}
    >
      {children}
    </button>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div
      className="mt-4 rounded-lg p-6 text-center text-xs text-slate-500"
      style={{ background: 'var(--glass-bg)', border: '1px dashed var(--glass-border)' }}
    >
      {text}
    </div>
  );
}
