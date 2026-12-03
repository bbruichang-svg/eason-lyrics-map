// Generates supabase/seed-places-v3.sql from src/data/locations.ts.
// LOCATIONS is the single source of truth; run `npm run gen:seed` after
// editing locations.ts to keep the Supabase songs_places table in sync.
//
// Node 24+ runs .ts directly via built-in type stripping.

import { LOCATIONS } from '../src/data/locations.ts';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, '..', 'supabase', 'seed-places-v3.sql');

function sqlStr(s: string | undefined | null): string {
  if (s == null || s === '') return 'NULL';
  return `'${s.replace(/'/g, "''")}'`;
}

function sqlNum(n: number): string {
  return Number.isFinite(n) ? String(n) : 'NULL';
}

// slug must be UNIQUE — fail loudly instead of emitting SQL that breaks on insert.
const counts = new Map<string, number>();
for (const loc of LOCATIONS) counts.set(loc.id, (counts.get(loc.id) ?? 0) + 1);
const dupes = [...counts.entries()].filter(([, n]) => n > 1);
if (dupes.length) {
  console.error('Aborting: duplicate LOCATIONS slugs would violate songs_places.slug UNIQUE:');
  for (const [slug, n] of dupes) console.error(`  ${slug} (x${n})`);
  process.exit(1);
}

const lines: string[] = [];
lines.push('-- Auto-generated from src/data/locations.ts by scripts/gen-places-seed.ts');
lines.push('-- Do not edit by hand; run `npm run gen:seed` to regenerate.');
lines.push('');
lines.push('-- 清空旧数据（注意会级联删除 checkins / comments）');
lines.push('DELETE FROM comments;');
lines.push('DELETE FROM checkin_photos;');
lines.push('DELETE FROM checkins;');
lines.push('DELETE FROM songs_places;');
lines.push('');
lines.push(
  'INSERT INTO songs_places (slug, city_name, lat, lng, country_area, song_title, lyric_text, place_type, place_story, is_visible) VALUES'
);

const rows = LOCATIONS.map((loc) => {
  const song = loc.songs[0];
  const placeType = loc.tour ? 'concert' : 'lyric';
  const values = [
    sqlStr(loc.id),
    sqlStr(loc.name),
    sqlNum(loc.lat),
    sqlNum(loc.lng),
    sqlStr(loc.country),
    sqlStr(song?.name ?? '未知'),
    sqlStr(song?.lyric),
    `'${placeType}'`,
    sqlStr(loc.description),
    'true',
  ].join(', ');
  return `  (${values})`;
});
lines.push(rows.join(',\n') + ';');
lines.push('');

writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Wrote ${LOCATIONS.length} places to ${outPath}`);
