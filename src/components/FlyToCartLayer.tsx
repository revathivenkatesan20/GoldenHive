import { useEffect, useRef } from 'react';
import { useCart, type FlyParticle } from '../context/CartContext';
import { MarketImage } from './MarketImage';

function FlyingItem({
  particle,
  onComplete,
}: {
  particle: FlyParticle;
  onComplete: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const dx = particle.endX - particle.startX;
    const dy = particle.endY - particle.startY;
    const midX = dx * 0.48;
    const arcLift = Math.min(120, Math.max(48, Math.abs(dx) * 0.25));
    const midY = Math.min(0, dy * 0.5) - arcLift;

    const anim = el.animate(
      [
        {
          transform: 'translate(-50%, -50%) translate3d(0px, 0px, 0) scale(1)',
          opacity: 1,
        },
        {
          transform: `translate(-50%, -50%) translate3d(${midX}px, ${midY}px, 0) scale(0.82)`,
          opacity: 0.96,
          offset: 0.55,
        },
        {
          transform: `translate(-50%, -50%) translate3d(${dx}px, ${dy}px, 0) scale(0.24)`,
          opacity: 0.25,
        },
      ],
      {
        duration: 560,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );

    anim.onfinish = () => onComplete(particle.id);
    return () => anim.cancel();
  }, [particle, onComplete]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={{
        left: `${particle.startX}px`,
        top: `${particle.startY}px`,
      }}
      className="pointer-events-none fixed z-[100] h-12 w-12 overflow-hidden rounded-full border-2 border-[#FF6A1F] bg-[#FAF6EE] shadow-[0_8px_22px_rgba(1,50,48,0.3)]"
    >
      <MarketImage
        src={particle.imageUrl}
        alt=""
        title=""
        className="h-full w-full"
      />
    </div>
  );
}

export function FlyToCartLayer() {
  const { flyParticles, removeFlyParticle } = useCart();
  if (flyParticles.length === 0) return null;

  return (
    <>
      {flyParticles.map((p) => (
        <FlyingItem key={p.id} particle={p} onComplete={removeFlyParticle} />
      ))}
    </>
  );
}
