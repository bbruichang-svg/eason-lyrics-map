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

There is currently no test script in `package.json`.

## Environment and external services

The app requires Supabase browser env vars in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Supabase setup files live in `supabase/`:

- `schema.sql` for tables/RLS
- `seed-places.sql` and `seed-places-v2.sql` for seed data

Supabase client setup is in `src/lib/supabase.ts`, and auth state is provided by `src/components/AuthProvider.tsx`.

## Architecture overview

This is a Next.js App Router project for an Eason lyric-location/check-in map.

- `src/app/layout.tsx` sets metadata, imports `globals.css`, and wraps routes with `I18nProvider`.
- `src/app/page.tsx` is the 3D Earth Sound landing/explorer experience. It manages landing/explorer mode, decade state, hovered/selected locations, HUD state, and passes interaction callbacks into `Globe3D`.
- `src/components/Globe3D.tsx` owns the Three.js/R3F globe scene: Earth textures from `public/textures/earth`, marker clustering, marker hover/select callbacks, arcs, camera presets, and OrbitControls.
- `src/components/GlobeCityCard.tsx` is the selected city detail panel for the 3D globe. Its primary action routes to `/checkin/[id]` because check-in IDs come from static `LOCATIONS`.
- Static lyric landmarks are defined in `src/data/locations.ts`. This is the source of truth for the 3D globe, profile mini-map, wishlist, and `/checkin/[id]` route.
- Supabase-backed place/check-in/comment types are in `src/types/database.ts`. Supabase place detail pages under `/place/[id]` use `songs_places` data and should not be assumed to share IDs with `LOCATIONS`.
- Legacy/secondary 2D map code still exists in `src/components/LeafletMap.tsx`, `MapWrapper.tsx`, `MapFilterBar.tsx`, and `TourRouteLayer.tsx`. The homepage currently uses the 3D globe, not the Leaflet map.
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
