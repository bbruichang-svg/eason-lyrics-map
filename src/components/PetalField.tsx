'use client';

import { useMemo, useSyncExternalStore } from 'react';

const PETAL_COLORS = ['#d46a87', '#b94339', '#d8902f', '#d3b84f', '#8e6aa8', '#eee7d9'];

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// Render client-only: petals are decorative and animation-driven, and their
// inline styles (float precision, `background` shorthand) get normalized by
// the browser CSSOM, which would mismatch server-rendered HTML on hydration.
// useSyncExternalStore returns false during SSR + hydration, then true.
const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface PetalFieldProps {
  mode: 'landing' | 'explorer';
}

export default function PetalField({ mode }: PetalFieldProps) {
  const mounted = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);

  const petals = useMemo(() => {
    const count = mode === 'landing' ? 28 : 12;
    return Array.from({ length: count }, (_, i) => {
      const size = 5 + seededRandom(i * 13 + 1) * 12;
      return {
        id: i,
        left: seededRandom(i * 17 + 2) * 100,
        top: seededRandom(i * 19 + 3) * 100,
        size,
        color: PETAL_COLORS[Math.floor(seededRandom(i * 23 + 4) * PETAL_COLORS.length)],
        delay: seededRandom(i * 29 + 5) * -18,
        duration: 12 + seededRandom(i * 31 + 6) * 18,
        drift: 12 + seededRandom(i * 37 + 7) * 42,
        rotate: seededRandom(i * 41 + 8) * 360,
        opacity: mode === 'landing' ? 0.28 + seededRandom(i * 43 + 9) * 0.34 : 0.08 + seededRandom(i * 43 + 9) * 0.12,
      };
    });
  }, [mode]);

  if (!mounted) return null;

  return (
    <div className={`petal-field petal-field--${mode}`} aria-hidden="true">
      {petals.map((petal) => (
        <span
          key={petal.id}
          className="petal"
          style={{
            left: `${petal.left}%`,
            top: `${petal.top}%`,
            width: `${petal.size}px`,
            height: `${petal.size * 1.55}px`,
            background: petal.color,
            opacity: petal.opacity,
            animationDelay: `${petal.delay}s`,
            animationDuration: `${petal.duration}s`,
            ['--petal-drift' as string]: `${petal.drift}px`,
            ['--petal-rotate' as string]: `${petal.rotate}deg`,
          }}
        />
      ))}
    </div>
  );
}
