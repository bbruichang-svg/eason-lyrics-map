# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Important Next.js note

This project uses Next.js `16.2.9`. This version has breaking changes from older Next.js versions; before changing App Router behavior, image handling, config, CSS, or build behavior, read the relevant local docs under `node_modules/next/dist/docs/`.

## Commands

Run commands from `/home/bbruichang/coding/practise/my-app` or use `npm --prefix /home/bbruichang/coding/practise/my-app ...`.

- Install dependencies: `npm install`
- Start development server: `npm run dev`
- Production build: `npm run build`
- Start production server after build: `npm run start`
- Lint: `npm run lint`
- Regenerate Supabase place seed from `src/data/locations.ts`: `npm run gen:seed` (writes `supabase/seed-places-v3.sql`)

There is currently no test script in `package.json`.

## Environment and external services

The app requires Supabase browser env vars in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Supabase setup files live in `supabase/`:

- `schema.sql` for tables/RLS (includes `songs_places.slug` and a migration block for existing DBs)
- `seed-places-v3.sql` — generated place-level seed with slugs (run `npm run gen:seed` to regenerate from `src/data/locations.ts`); `seed-places.sql` / `seed-places-v2.sql` are older song-level seeds kept for reference

Supabase client setup is in `src/lib/supabase.ts`, and auth state is provided by `src/components/AuthProvider.tsx`.

## Architecture overview

This is a Next.js App Router project for an Eason lyric-location/check-in map.

- `src/app/layout.tsx` sets metadata, imports `globals.css`, and wraps routes with `I18nProvider`.
- `src/app/page.tsx` is the 3D Earth Sound landing/explorer experience. It manages landing/explorer mode, decade state, hovered/selected locations, HUD state, and passes interaction callbacks into `Globe3D`.
- `src/components/Globe3D.tsx` owns the Three.js/R3F globe scene: Earth textures from `public/textures/earth`, marker clustering, marker hover/select callbacks, arcs, camera presets, and OrbitControls.
- `src/components/GlobeCityCard.tsx` is the selected city detail panel for the 3D globe. Its actions route to `/checkin/[slug]` (check in) and `/place/[slug]` (detail + comments), where the slug is `location.id` from static `LOCATIONS`.
- Static lyric landmarks are defined in `src/data/locations.ts`. This is the **single source of truth** for the 3D globe, profile mini-map, wishlist, `/checkin/[slug]`, and the Supabase `songs_places` seed.
- Supabase-backed place/check-in/comment types are in `src/types/database.ts`. `songs_places` has a `slug` column equal to `LOCATIONS.id`; `/place/[slug]` looks up by slug. `checkins.place_id` and `comments.place_id` are `songs_places` UUIDs (FK), so writes must resolve slug → UUID first (see `useCheckins` and `src/app/checkin/[id]/page.tsx`). `useCheckins` joins `songs_places(slug)` on read to map checkins back to slugs.
- The `songs_places` seed is generated from `LOCATIONS` by `scripts/gen-places-seed.ts` (run `npm run gen:seed`) into `supabase/seed-places-v3.sql`. Regenerate after editing `locations.ts` to avoid drift.
- Profile/check-in functionality uses `src/hooks/useCheckins.ts`, `src/hooks/useWishlist.ts`, `src/app/profile/page.tsx`, and `src/app/checkin/[id]/page.tsx`.

## Styling and assets

- Global theme, HUD styles, Leaflet overrides, 3D/animation utilities, and responsive rules are in `src/app/globals.css`.
- Tailwind v3 config is `tailwind.config.mjs`; keep it as a named `config` export.
- Earth textures are served from `public/textures/earth/` and loaded by `Globe3D`.
- `next.config.ts` currently allows optimized remote images from `*.supabase.co` and `images.unsplash.com`.
- Some native `<img>` tags are intentional for FileReader `data:` previews and unknown OAuth/CDN avatar URLs; do not blindly convert them to `next/image` unless image host/runtime implications are handled.

## Verification expectations

After meaningful changes, run:

```bash
npm run lint
npm run build
```

Current expected baseline is lint with zero warnings/errors and a successful production build.
