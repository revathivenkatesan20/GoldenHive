import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Heart } from 'lucide-react';

interface HeartBurstButtonProps {
  active: boolean;
  onToggle: () => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

const BURST_PARTICLES = [
  { angle: 0, dist: 30, size: 6, color: '#FF6A1F', delay: 0 },
  { angle: 36, dist: 24, size: 4, color: '#FBBF24', delay: 25 },
  { angle: 72, dist: 31, size: 5, color: '#FB7185', delay: 10 },
  { angle: 108, dist: 25, size: 4, color: '#FF6A1F', delay: 30 },
  { angle: 144, dist: 30, size: 6, color: '#F97316', delay: 0 },
  { angle: 180, dist: 24, size: 4, color: '#FBBF24', delay: 20 },
  { angle: 216, dist: 31, size: 5, color: '#FB7185', delay: 10 },
  { angle: 252, dist: 25, size: 4, color: '#FF6A1F', delay: 28 },
  { angle: 288, dist: 30, size: 6, color: '#E25711', delay: 0 },
  { angle: 324, dist: 24, size: 4, color: '#FBBF24', delay: 18 },
];

export function HeartBurstButton({
  active,
  onToggle,
  ariaLabel,
  size = 'sm',
  className = '',
}: HeartBurstButtonProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [mode, setMode] = useState<'idle' | 'burst' | 'unlike'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    const willActivate = !active;
    onToggle();
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (willActivate) {
      setMode('burst');
      setBurstKey((k) => k + 1);
      timerRef.current = window.setTimeout(() => setMode('idle'), 680);
    } else {
      setMode('unlike');
      setBurstKey((k) => k + 1);
      timerRef.current = window.setTimeout(() => setMode('idle'), 280);
    }
  };

  const buttonDim = size === 'md' ? 'h-10 w-10' : 'h-8 w-8';
  const iconDim = size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  const distScale = size === 'md' ? 1.2 : 1;

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className={`flex ${buttonDim} items-center justify-center rounded-full border shadow-xs transition-colors ${
        active
          ? 'border-[#FF6A1F] bg-[#FAF6EE] text-[#FF6A1F]'
          : 'border-[#013230]/12 bg-[#FAF6EE]/92 text-[#013230]/65 hover:border-[#FF6A1F] hover:text-[#FF6A1F]'
      } ${className}`}
    >
      {/* Expanding shockwave ring + radial burst particles */}
      {mode === 'burst' && (
        <span
          key={`fx-${burstKey}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          <span className="animate-heart-burst-ring absolute left-1/2 top-1/2 h-full w-full rounded-full border-[#FF6A1F]" />
          <span
            className="animate-heart-burst-ring absolute left-1/2 top-1/2 h-[72%] w-[72%] rounded-full border-[#FBBF24]"
            style={{ animationDelay: '65ms' }}
          />
          {BURST_PARTICLES.map((p, idx) => {
            const style = {
              '--angle': `${p.angle}deg`,
              '--dist': `${Math.round(p.dist * distScale)}px`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}ms`,
            } as CSSProperties;
            return (
              <span
                key={idx}
                style={style}
                className="animate-heart-burst-particle absolute left-1/2 top-1/2 rounded-full"
              />
            );
          })}
        </span>
      )}

      <Heart
        key={`icon-${burstKey}`}
        className={`relative z-10 ${iconDim} transition-colors ${
          active ? 'fill-[#FF6A1F] text-[#FF6A1F]' : ''
        } ${
          mode === 'burst'
            ? 'animate-heart-pop'
            : mode === 'unlike'
              ? 'animate-heart-unlike'
              : ''
        }`}
      />
    </button>
  );
}
