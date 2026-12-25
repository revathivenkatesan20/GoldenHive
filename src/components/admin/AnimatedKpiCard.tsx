import { useEffect, useState, type ReactNode } from 'react';

interface AnimatedKpiCardProps {
  label: string;
  targetValue: number;
  formatter?: (val: number) => string;
  icon: ReactNode;
  iconTone?: 'teal' | 'orange';
  trendLabel: string;
  trendTone?: 'teal' | 'orange' | 'muted';
  delayMs?: number;
  onClick?: () => void;
}

export function AnimatedKpiCard({
  label,
  targetValue,
  formatter = (v) => String(Math.round(v)),
  icon,
  iconTone = 'teal',
  trendLabel,
  trendTone = 'teal',
  delayMs = 0,
  onClick,
}: AnimatedKpiCardProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || targetValue === 0) {
      setDisplayValue(targetValue);
      return;
    }

    const duration = 760;
    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(targetValue * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayValue(targetValue);
      }
    };

    const startTimer = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [targetValue, delayMs]);

  const badgeTone =
    iconTone === 'orange'
      ? 'bg-[#FF6A1F] text-[#F3EBDD]'
      : 'bg-[#013230] text-[#F3EBDD]';

  const trendClass =
    trendTone === 'orange'
      ? 'bg-[#FF6A1F]/14 text-[#E25711]'
      : trendTone === 'teal'
        ? 'bg-[#013230]/10 text-[#013230]'
        : 'bg-[#EAE0CE] text-[#013230]/65';

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[#013230]/72">{label}</p>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${badgeTone}`}
        >
          {icon}
        </span>
      </div>

      <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#013230] tabular-nums">
        {formatter(displayValue)}
      </p>

      <div className="mt-2.5 flex items-center">
        <span
          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${trendClass}`}
        >
          {trendLabel}
        </span>
      </div>
    </>
  );

  const sharedClasses =
    'animate-admin-kpi group flex w-full flex-col justify-between rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FF6A1F]/35 hover:shadow-[0_10px_24px_rgba(1,50,48,0.08)] sm:p-5';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={{ animationDelay: `${delayMs}ms` }}
        className={sharedClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <div style={{ animationDelay: `${delayMs}ms` }} className={sharedClasses}>
      {content}
    </div>
  );
}
