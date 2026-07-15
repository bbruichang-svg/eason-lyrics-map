// Achievement aggregation for the profile - all derived from a user's
// checkins + the static LOCATIONS/SONG_FAMILY data, so there's no new data
// layer. Kept as a pure function so it's trivially testable and the profile
// just renders the result.
//
// Streak days: counts consecutive calendar days (in the user's local
// timezone) that have at least one checkin, ending at the most recent
// checkin. A gap of one day breaks it.

import { LOCATIONS, type Location } from '@/data/locations';
import { SONG_FAMILY } from '@/utils/music-kind';
import { CONCERT_CITIES, type ConcertCity } from '@/data/concerts';

export interface SongFamilyProgress {
  name: string;
  lit: number;
  total: number;
  /** all cities in this family checked in -> "completed" */
  complete: boolean;
}

export interface ConcertProgress {
  /** the concert-city a user has checked into (matched by city name) */
  city: ConcertCity;
  /** how many of that city's shows the user could have attended — kept for the
   *  sub display; "lit" semantics = the city is visited at all (1) */
  visited: boolean;
}

export interface Achievements {
  /** unique places checked in */
  citiesLit: number;
  citiesTotal: number;
  /** checkType === 'real' count */
  realCheckins: number;
  /** unique countries/regions among checked-in places */
  countries: number;
  /** consecutive calendar days with >=1 checkin, ending at most recent */
  streakDays: number;
  /** song families fully checked-in (every member city lit) */
  familiesComplete: number;
  familiesTotal: number;
  /** per-family progress, most-complete first; complete ones flagged */
  families: SongFamilyProgress[];
  /** concert footprint: how many concert-tour cities the user has visited
   *  (matched by city name against CONCERT_CITIES). Total shows attended is
   *  not tracked (checkins are per lyric-landmark, not per show), so this is
   *  "you've been to a city where Eason held a concert". */
  concertCitiesVisited: number;
  concertCitiesTotal: number;
  /** the visited concert cities, sorted by the city's show count (biggest
   *  fan footprint first) */
  concertVisited: ConcertProgress[];
}

// The Checkin shape useCheckins exposes (locationId is a LOCATIONS slug).
interface CheckinLike {
  locationId: string;
  createdAt: string;
  checkType: 'real' | 'virtual';
}

// LOCATIONS by id (slug) for country lookup. Built once.
const LOC_BY_ID = new Map<string, Location>(LOCATIONS.map((l) => [l.id, l]));

function localDayKey(iso: string): string {
  // Format as YYYY-MM-DD in the user's local timezone so "same day" matches
  // the user's perception, not UTC. toLocaleDateString with en-CA gives
  // YYYY-MM-DD.
  return new Date(iso).toLocaleDateString('en-CA');
}

export function computeAchievements(checkins: CheckinLike[]): Achievements {
  const checkedSlugs = new Set(checkins.map((c) => c.locationId));

  const citiesLit = checkedSlugs.size;
  const realCheckins = checkins.filter((c) => c.checkType === 'real').length;

  const countries = new Set<string>();
  for (const slug of checkedSlugs) {
    const loc = LOC_BY_ID.get(slug);
    if (loc) countries.add(loc.country);
  }

  // Streak: sort checkins by time, walk unique local days, count the
  // trailing run of consecutive days ending at the most recent.
  const days = [...new Set(checkins.map((c) => localDayKey(c.createdAt)))].sort();
  let streakDays = 0;
  if (days.length > 0) {
    streakDays = 1;
    for (let i = days.length - 1; i > 0; i--) {
      const cur = new Date(days[i]);
      const prev = new Date(days[i - 1]);
      const diffDays = Math.round((cur.getTime() - prev.getTime()) / 86_400_000);
      if (diffDays === 1) streakDays++;
      else break;
    }
  }

  // Song families: a family is "complete" when every member city is checked.
  const families: SongFamilyProgress[] = [];
  for (const [name, locs] of SONG_FAMILY) {
    const total = locs.length;
    const lit = locs.filter((l) => checkedSlugs.has(l.id)).length;
    families.push({ name, lit, total, complete: lit === total });
  }
  families.sort((a, b) => b.lit - a.lit || b.total - a.total);

  const familiesComplete = families.filter((f) => f.complete).length;

  // Concert footprint: which concert-tour cities the user has visited. We
  // match by city name (LOCATIONS.city -> CONCERT_CITIES.city). Some
  // concert cities aren't lyric landmarks (e.g. 宁波/合肥/泉州) so they can't
  // be "visited" via checkins - they're aspirational here. The visited set is
  // the cities the user has a checkin in.
  const visitedCityNames = new Set<string>();
  for (const slug of checkedSlugs) {
    const loc = LOC_BY_ID.get(slug);
    if (loc) visitedCityNames.add(loc.city);
  }
  const concertVisited = CONCERT_CITIES
    .filter((c) => visitedCityNames.has(c.city))
    .map((c) => ({ city: c, visited: true }))
    // biggest fan footprint first: cities where Eason played the most shows
    // that the user has been to.
    .sort((a, b) => b.city.shows - a.city.shows);
  const concertCitiesVisited = concertVisited.length;

  return {
    citiesLit,
    citiesTotal: LOCATIONS.length,
    realCheckins,
    countries: countries.size,
    streakDays,
    familiesComplete,
    familiesTotal: families.length,
    families,
    concertCitiesVisited,
    concertCitiesTotal: CONCERT_CITIES.length,
    concertVisited,
  };
}
