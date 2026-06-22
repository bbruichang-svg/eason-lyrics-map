'use client';

import { useEffect, useState, useCallback } from 'react';

interface Particle {
  id: number;
  x: number;
  y: number;
  char: string;
  size: number;
  speed: number;
  rotation: number;
  rotSpeed: number;
  opacity: number;
  delay: number;
}

const EMOJIS = ['🎵', '🎶', '✨', '💫', '🎤', '📀', '💿', '⭐', '🎼', '♩', '♪', '♫'];

interface CheckinCelebrationProps {
  onComplete?: () => void;
  duration?: number;
}

export default function CheckinCelebration({
  onComplete,
  duration = 3000,
}: CheckinCelebrationProps) {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [visible, setVisible] = useState(true);

  const generateParticles = useCallback(() => {
    const items: Particle[] = [];
    const count = 40;
    for (let i = 0; i < count; i++) {
      items.push({
        id: i,
        x: Math.random() * 100,
        y: -10 - Math.random() * 20,
        char: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
        size: 14 + Math.random() * 20,
        speed: 0.3 + Math.random() * 0.8,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 6,
        opacity: 0.6 + Math.random() * 0.4,
        delay: Math.random() * 800,
      });
    }
    return items;
  }, []);

  useEffect(() => {
    const particles = generateParticles();
    const timer = setTimeout(() => {
      setParticles(particles);
    }, 0);

    const hideTimer = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, duration);

    return () => {
      clearTimeout(timer);
      clearTimeout(hideTimer);
    };
  }, [generateParticles, duration, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute animate-fade-in"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: p.size,
            opacity: p.opacity,
            animation: `particle-fall ${2 + p.speed}s ease-in ${p.delay}ms forwards`,
            transform: `rotate(${p.rotation}deg)`,
            ['--rot-speed' as string]: `${p.rotSpeed}deg`,
          }}
        >
          {p.char}
        </div>
      ))}

      {/* Center burst */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="animate-check-bloom text-center">
          <div
            className="w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-3"
            style={{ background: 'rgba(212,184,134,0.15)', border: '2px solid rgba(212,184,134,0.3)' }}
          >
            <span className="text-4xl">🎉</span>
          </div>
          <p className="text-lg font-semibold font-display" style={{ color: 'var(--primary)', textShadow: '0 0 20px rgba(212,184,134,0.3)' }}>
            打卡成功！
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes particle-fall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}