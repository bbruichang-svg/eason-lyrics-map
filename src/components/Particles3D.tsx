'use client';

import { useMemo } from 'react';

interface Particle {
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  color: string;
}

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export default function Particles3D() {
  const particles = useMemo<Particle[]>(() => {
    const colors = [
      'rgba(56, 189, 248, 0.35)',
      'rgba(245, 158, 11, 0.28)',
      'rgba(139, 92, 246, 0.24)',
      'rgba(236, 72, 153, 0.2)',
    ];

    return Array.from({ length: 20 }, (_, i) => ({
      x: seededRandom(i * 11 + 1) * 100,
      y: seededRandom(i * 17 + 2) * 100,
      size: seededRandom(i * 23 + 3) * 2 + 0.8,
      duration: seededRandom(i * 31 + 4) * 18 + 18,
      delay: seededRandom(i * 41 + 5) * -24,
      color: colors[Math.floor(seededRandom(i * 47 + 6) * colors.length)],
    }));
  }, []);

  return (
    <div className="particles-container" style={{ opacity: 0.55 }}>
      {particles.map((p, i) => (
        <div
          key={i}
          className="particle"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
