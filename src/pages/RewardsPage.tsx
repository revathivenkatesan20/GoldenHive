import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Crown,
  Gift,
  Lock,
  Percent,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { api, formatINR, type CatalogResponse } from '../api';
import { useCart } from '../context/CartContext';
import type { Order, Product, PublicUser } from '../types';
import { MarketImage } from '../components/MarketImage';
import { ShopShell } from '../components/ShopShell';

const REWARD_HAMPER_IMG = '/src/assets/images/reward_gift_hamper_1798005926880.jpg';

type PreviewPreset = 'live' | '0' | '1' | '3' | '5';

interface CelebrationState {
  id: number;
  label: string;
}

const SPARKS: { dx: string; dy: string; color: string; delay: string }[] = [
  { dx: '-56px', dy: '-48px', color: '#FF6A1F', delay: '0ms' },
  { dx: '-28px', dy: '-70px', color: '#F3EBDD', delay: '40ms' },
  { dx: '0px', dy: '-78px', color: '#013230', delay: '20ms' },
  { dx: '32px', dy: '-66px', color: '#FF6A1F', delay: '60ms' },
  { dx: '58px', dy: '-44px', color: '#E25711', delay: '30ms' },
  { dx: '-46px', dy: '-18px', color: '#05423F', delay: '50ms' },
  { dx: '48px', dy: '-16px', color: '#FF6A1F', delay: '70ms' },
  { dx: '18px', dy: '-38px', color: '#013230', delay: '10ms' },
];

interface RewardsPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  customerToken: string | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

export function RewardsPage({
  catalog,
  customerUser,
  customerToken,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: RewardsPageProps) {
  const navigate = useNavigate();
  const {
    sessionOrdersCount,
    sessionTotalSpent,
    freeDeliveryPass,
    applyCouponAndOpen,
    claimFreeDeliveryPass,
    addFreebieToCart,
  } = useCart();

  const [orders, setOrders] = useState<Order[]>([]);
  const [freebiePickerOpen, setFreebiePickerOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewPreset>('live');
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const claimTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (claimTimerRef.current) window.clearTimeout(claimTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!customerToken || !customerUser) {
      setOrders([]);
      return;
    }
    api
      .getMyOrders(customerToken)
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]));
  }, [customerToken, customerUser, sessionOrdersCount]);

  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  // Real order counts + optional preview override for live demos/interviews
  const validOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
  const liveOrderCount = customerUser ? validOrders.length : sessionOrdersCount;
  const liveTotalSpent = customerUser
    ? validOrders.reduce((s, o) => s + o.totalAmount, 0)
    : sessionTotalSpent;

  const orderCount =
    previewMode === 'live' ? liveOrderCount : Number(previewMode);
  const totalSpent =
    previewMode === 'live'
      ? liveTotalSpent
      : previewMode === '0'
        ? 0
        : previewMode === '1'
          ? 640
          : previewMode === '3'
            ? 1480
            : 2650;

  const eligibleFreebieProducts = useMemo(
    () => activeProducts.filter((p) => p.stock > 0 && p.price <= 260).slice(0, 8),
    [activeProducts],
  );

  const triggerCelebration = (label: string, afterMs?: () => void) => {
    const id = Date.now();
    setCelebration({ id, label });
    window.setTimeout(() => {
      setCelebration((prev) => (prev?.id === id ? null : prev));
    }, 1350);
    if (afterMs) {
      if (claimTimerRef.current) window.clearTimeout(claimTimerRef.current);
      claimTimerRef.current = window.setTimeout(afterMs, 520);
    }
  };

  const milestones = useMemo(() => {
    const raw = [
      {
        id: 'first-order',
        step: '1st Order',
        shortTitle: '1st Purchase',
        title: '1st Purchase',
        code: 'FIRST15',
        perk: '15% Off your basket',
        description: 'Unlock 15% off your next grocery order (up to ₹250 off, no minimum spend).',
        unlocked: orderCount >= 1,
        hint: `Complete ${Math.max(1, 1 - orderCount)} order to unlock`,
        icon: Percent,
        celebrationText: '+15% OFF Claimed!',
        onClaim: () =>
          triggerCelebration('+15% OFF Claimed!', () => applyCouponAndOpen('FIRST15')),
      },
      {
        id: 'spend-999',
        step: '₹999 Spent',
        shortTitle: '₹999 Spend Pass',
        title: '₹999 Spend Pass',
        code: 'FREE DELIVERY',
        perk: 'Skip the ₹49 fee',
        description: 'Enjoy zero delivery fee on your next basket regardless of order total.',
        unlocked: totalSpent >= 999,
        hint: `Spend ${formatINR(Math.max(0, 999 - totalSpent))} more to unlock`,
        icon: Truck,
        celebrationText: 'Free Delivery Unlocked!',
        claimLabel: freeDeliveryPass ? 'Pass Applied' : 'Claim & Apply',
        onClaim: () =>
          triggerCelebration('Free Delivery Claimed!', () => claimFreeDeliveryPass()),
      },
      {
        id: 'third-order',
        step: '3rd Order',
        shortTitle: 'Free Product',
        title: '3rd Order Freebie',
        code: '₹0 ITEM',
        perk: 'Pick 1 Free Product at ₹0',
        description: 'Choose any eligible fresh produce, dairy, or pantry staple for ₹0.',
        unlocked: orderCount >= 3,
        hint: `Complete ${Math.max(1, 3 - orderCount)} more ${3 - orderCount === 1 ? 'order' : 'orders'} to unlock`,
        icon: Gift,
        celebrationText: 'Gift Reward Ready!',
        claimLabel: 'Claim & Apply',
        onClaim: () => {
          triggerCelebration('Pick Your ₹0 Gift!');
          setFreebiePickerOpen(true);
        },
      },
      {
        id: 'fifth-order',
        step: '5th Order',
        shortTitle: 'VIP ₹100 Off',
        title: '5th Order VIP',
        code: 'VIP100',
        perk: 'Flat ₹100 Off',
        description: 'VIP loyalty perk: flat ₹100 instant discount on any basket above ₹250.',
        unlocked: orderCount >= 5,
        hint: `Complete ${Math.max(1, 5 - orderCount)} more ${5 - orderCount === 1 ? 'order' : 'orders'} to unlock`,
        icon: Crown,
        celebrationText: 'Flat ₹100 OFF Claimed!',
        onClaim: () =>
          triggerCelebration('Flat ₹100 OFF Claimed!', () => applyCouponAndOpen('VIP100')),
      },
    ];

    const firstLockedIdx = raw.findIndex((m) => !m.unlocked);
    return raw.map((item, idx) => ({
      ...item,
      status: item.unlocked
        ? ('UNLOCKED' as const)
        : idx === firstLockedIdx
          ? ('IN PROGRESS' as const)
          : ('LOCKED' as const),
    }));
  }, [orderCount, totalSpent, freeDeliveryPass, applyCouponAndOpen, claimFreeDeliveryPass]);

  const unlockedCount = milestones.filter((m) => m.unlocked).length;

  // Horizontal connector progress (0%, 33%, 66%, 100%)
  const completedSteps = milestones.filter((m) => m.unlocked).length;
  const roadmapPct =
    completedSteps <= 1 ? (completedSteps === 1 ? 16 : 0) : Math.min(100, ((completedSteps - 1) / 3) * 100);

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      {/* Floating Celebration Toast + Confetti Burst Overlay */}
      {celebration && (
        <div
          key={celebration.id}
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-1/3 z-[60] -translate-x-1/2"
        >
          <div className="relative flex items-center justify-center">
            {SPARKS.map((spark, i) => (
              <span
                key={i}
                style={
                  {
                    '--dx': spark.dx,
                    '--dy': spark.dy,
                    backgroundColor: spark.color,
                    animationDelay: spark.delay,
                  } as CSSProperties
                }
                className="animate-reward-spark absolute h-2.5 w-2.5 rounded-full"
              />
            ))}
            <div className="animate-reward-rise-fade flex items-center gap-2 whitespace-nowrap rounded-full bg-[#013230] px-5 py-2.5 font-mono text-xs font-bold text-[#F3EBDD] shadow-2xl ring-2 ring-[#FF6A1F]">
              <Sparkles className="h-4 w-4 text-[#FF8A4C]" />
              <span>{celebration.label}</span>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            const idx = (window.history.state as { idx?: number } | null)?.idx;
            if (typeof idx === 'number' && idx > 0) navigate(-1);
            else navigate('/catalog');
          }}
          aria-label="Go back"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>

        {/* Compact Deep-Teal Top Header Card */}
        <section className="overflow-hidden rounded-3xl bg-[#013230] text-[#F3EBDD]">
          <div className="grid grid-cols-1 items-center gap-6 p-5 sm:p-7 md:grid-cols-12">
            <div className="md:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-medium tracking-wider uppercase text-[#FF8A4C]">
                  GoldenHive Loyalty Program
                </p>

                {/* Subtle Preview Unlocked State Toggle (for demos/interviews) */}
                <div
                  role="group"
                  aria-label="Preview unlocked state"
                  className="inline-flex items-center gap-0.5 rounded-lg bg-white/10 p-0.5"
                >
                  {(
                    [
                      { key: 'live', label: 'Live' },
                      { key: '0', label: '0' },
                      { key: '1', label: '1' },
                      { key: '3', label: '3' },
                      { key: '5', label: '5' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPreviewMode(opt.key)}
                      className={`h-6 rounded-md px-2 font-mono text-[10px] font-semibold transition-colors ${
                        previewMode === opt.key
                          ? 'bg-[#FF6A1F] text-white'
                          : 'text-[#F3EBDD]/75 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <h1 className="mt-2 font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                Rewards &amp; Milestones
              </h1>
              <p className="mt-1.5 max-w-[54ch] text-xs leading-relaxed text-[#F3EBDD]/80 sm:text-sm">
                Claim unlocked coupons and freebies immediately, or complete your next order on the
                roadmap below to unlock more perks.
              </p>

              {/* Header Stats */}
              <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-[#F3EBDD]/12 pt-4">
                <div>
                  <span className="block font-mono text-2xl font-bold text-white tabular-nums">
                    {orderCount}
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Orders completed</span>
                </div>
                <div>
                  <span className="block font-mono text-2xl font-bold text-white tabular-nums">
                    {formatINR(totalSpent)}
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Total spent</span>
                </div>
                <div>
                  <span className="block font-mono text-2xl font-bold text-[#FF8A4C] tabular-nums">
                    {unlockedCount} / 4
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Rewards unlocked</span>
                </div>
                {previewMode !== 'live' && (
                  <span className="font-mono text-[10px] text-[#FF8A4C]">
                    Previewing {previewMode} {previewMode === '1' ? 'order' : 'orders'}
                  </span>
                )}
              </div>
            </div>

            <div className="hidden justify-end md:col-span-4 md:flex">
              <img
                src={REWARD_HAMPER_IMG}
                alt="GoldenHive gourmet grocery reward gift hamper tied with orange ribbon"
                referrerPolicy="no-referrer"
                className="h-44 w-44 rounded-2xl object-cover lg:h-48 lg:w-48"
              />
            </div>
          </div>
        </section>

        {/* 1. Offer & Reward Cards FIRST (Right below header) */}
        <section aria-label="Active offers and unlocked rewards" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#013230] sm:text-2xl">
                Active Offers &amp; Rewards
              </h2>
              <p className="mt-0.5 text-xs text-[#013230]/62">
                Claim unlocked perks straight into your basket drawer
              </p>
            </div>
            {!customerUser && previewMode === 'live' && (
              <button
                type="button"
                onClick={() => onOpenAccount('orders')}
                className="text-xs font-semibold text-[#FF6A1F] hover:underline"
              >
                Sign in to sync past orders
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {milestones.map((m, idx) => {
              const Icon = m.icon;
              const isUnlocked = m.status === 'UNLOCKED';
              const isInProgress = m.status === 'IN PROGRESS';

              return (
                <article
                  key={m.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 ${
                    isUnlocked
                      ? 'border-[#FF6A1F]/45 bg-[#FAF6EE] shadow-[0_8px_24px_rgba(255,106,31,0.12)]'
                      : isInProgress
                        ? 'border-[#013230]/18 bg-[#FAF6EE]'
                        : 'border-[#013230]/10 bg-[#FAF6EE]/70 opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div
                        style={isUnlocked ? { animationDelay: `${idx * 180}ms` } : undefined}
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          isUnlocked
                            ? 'animate-reward-float bg-[#FF6A1F] text-white shadow-[0_6px_16px_rgba(255,106,31,0.32)]'
                            : isInProgress
                              ? 'bg-[#013230] text-[#FF8A4C]'
                              : 'bg-[#E7DEC9] text-[#013230]/45'
                        }`}
                      >
                        {isUnlocked || isInProgress ? (
                          <Icon className="h-5 w-5" />
                        ) : (
                          <Lock className="h-5 w-5" />
                        )}
                      </div>

                      <span
                        className={`font-mono text-[10px] font-bold tracking-wider uppercase ${
                          isUnlocked
                            ? 'text-[#FF6A1F]'
                            : isInProgress
                              ? 'text-[#013230]'
                              : 'text-[#013230]/45'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-lg font-bold leading-snug text-[#013230]">
                      {m.title}
                    </h3>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#013230]">
                      {m.code} <span className="text-[#013230]/35">·</span>{' '}
                      <span className="text-[#FF6A1F]">{m.perk}</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#013230]/70">
                      {m.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#013230]/8 pt-3.5">
                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={m.onClaim}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF6A1F] text-xs font-semibold text-white transition-colors hover:bg-[#E25711] active:scale-[0.98]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{m.claimLabel || 'Claim & Apply'}</span>
                      </button>
                    ) : (
                      <p className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#EDE4D3]/80 px-2 text-center text-[11px] font-medium text-[#013230]/65">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span className="truncate">{m.hint}</span>
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 2. Interactive Milestone Roadmap (Under Offer Cards) */}
        <section
          aria-label="Milestone roadmap"
          className="rounded-3xl border border-[#013230]/10 bg-[#FAF6EE] p-5 sm:p-7"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#013230] sm:text-2xl">
                Milestone Roadmap
              </h2>
              <p className="mt-0.5 text-xs text-[#013230]/62">
                Follow your path from first order to VIP perks
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#013230]/70 tabular-nums">
              {unlockedCount} of 4 milestones reached
            </span>
          </div>

          {/* Desktop & Tablet Horizontal Connected Step Roadmap */}
          <div className="hidden md:block">
            <div className="relative px-8 pt-4 pb-2">
              {/* Background Track Line */}
              <div className="absolute left-16 right-16 top-11 h-1.5 rounded-full bg-[#EDE4D3]" />
              {/* Glowing Completed Orange Progress Line */}
              <div
                className="absolute left-16 top-11 h-1.5 rounded-full bg-[#FF6A1F] shadow-[0_0_12px_rgba(255,106,31,0.55)] transition-all duration-500"
                style={{
                  width: `calc((100% - 8rem) * ${roadmapPct / 100})`,
                }}
              />

              <div className="relative z-10 grid grid-cols-4 gap-4">
                {milestones.map((m, idx) => {
                  const Icon = m.icon;
                  const isUnlocked = m.status === 'UNLOCKED';
                  const isInProgress = m.status === 'IN PROGRESS';

                  return (
                    <div key={m.id} className="flex flex-col items-center text-center">
                      <button
                        type="button"
                        onClick={isUnlocked ? m.onClaim : undefined}
                        aria-label={`${m.step} — ${m.status}`}
                        style={isUnlocked ? { animationDelay: `${idx * 220}ms` } : undefined}
                        className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 transition-transform ${
                          isUnlocked
                            ? 'animate-reward-node-earned cursor-pointer border-[#FF6A1F] bg-[#FF6A1F] text-white'
                            : isInProgress
                              ? 'animate-reward-active-ring cursor-default border-[#FF6A1F] bg-[#FAF6EE] text-[#013230]'
                              : 'cursor-default border-[#D8CEBB] bg-[#F3EBDD] text-[#013230]/40'
                        }`}
                      >
                        {isUnlocked ? (
                          <Check className="h-6 w-6 stroke-[2.6]" />
                        ) : isInProgress ? (
                          <Icon className="h-5 w-5 text-[#FF6A1F]" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}

                        <span
                          className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white text-[10px] ${
                            isUnlocked
                              ? 'bg-[#013230] text-[#FF8A4C]'
                              : 'bg-[#EDE4D3] text-[#013230]/50'
                          }`}
                        >
                          <Icon className="h-2.5 w-2.5" />
                        </span>
                      </button>

                      <p className="mt-4 font-mono text-xs font-bold text-[#013230]">
                        {m.step}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#013230]/82">
                        {m.shortTitle}
                      </p>
                      <p
                        className={`mt-1 text-[11px] ${
                          isUnlocked ? 'font-semibold text-[#FF6A1F]' : 'text-[#013230]/52'
                        }`}
                      >
                        {isUnlocked ? 'Tap to claim' : m.hint}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mobile Smooth Vertical Timeline Roadmap */}
          <div className="relative space-y-5 pl-1 md:hidden">
            <div className="absolute bottom-6 left-[1.5rem] top-6 w-1 rounded-full bg-[#EDE4D3]" />
            <div
              className="absolute left-[1.5rem] top-6 w-1 rounded-full bg-[#FF6A1F] shadow-[0_0_10px_rgba(255,106,31,0.5)] transition-all duration-500"
              style={{
                height: `calc((100% - 3rem) * ${roadmapPct / 100})`,
              }}
            />

            {milestones.map((m, idx) => {
              const Icon = m.icon;
              const isUnlocked = m.status === 'UNLOCKED';
              const isInProgress = m.status === 'IN PROGRESS';

              return (
                <div key={m.id} className="relative flex items-start gap-4">
                  <div
                    style={isUnlocked ? { animationDelay: `${idx * 180}ms` } : undefined}
                    className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
                      isUnlocked
                        ? 'animate-reward-node-earned border-[#FF6A1F] bg-[#FF6A1F] text-white'
                        : isInProgress
                          ? 'animate-reward-active-ring border-[#FF6A1F] bg-[#FAF6EE] text-[#FF6A1F]'
                          : 'border-[#D8CEBB] bg-[#F3EBDD] text-[#013230]/40'
                    }`}
                  >
                    {isUnlocked ? (
                      <Check className="h-5 w-5 stroke-[2.6]" />
                    ) : isInProgress ? (
                      <Icon className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-1">
                      <p className="font-mono text-xs font-bold text-[#013230]">{m.step}</p>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase ${
                          isUnlocked
                            ? 'text-[#FF6A1F]'
                            : isInProgress
                              ? 'text-[#013230]'
                              : 'text-[#013230]/45'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#013230]">{m.title}</p>
                    <p className="mt-0.5 text-xs text-[#013230]/65">
                      {isUnlocked ? m.perk : m.hint}
                    </p>
                    {isUnlocked && (
                      <button
                        type="button"
                        onClick={m.onClaim}
                        className="mt-2 inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF6A1F] px-3 text-[11px] font-semibold text-white"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{m.claimLabel || 'Claim & Apply'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Free Item Picker Modal for 3rd Order Milestone */}
        {freebiePickerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pick 1 free product"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#012422]/75 p-4"
            onClick={() => setFreebiePickerOpen(false)}
          >
            <div
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F3EBDD] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#013230]/12 pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#013230]">
                    Pick Your Free Item (₹0)
                  </h3>
                  <p className="text-xs text-[#013230]/65">
                    Added directly to your basket for ₹0 with your 3rd order reward.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFreebiePickerOpen(false)}
                  aria-label="Close free item picker"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#FAF6EE] hover:bg-[#EDE4D3]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {eligibleFreebieProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#013230]/10 bg-[#FAF6EE] p-2.5"
                  >
                    <MarketImage
                      src={p.imageUrl}
                      alt={p.name}
                      title={p.name}
                      className="aspect-[4/3] w-full rounded-xl"
                    />
                    <p className="mt-2 line-clamp-2 text-xs font-semibold text-[#013230]">
                      {p.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#013230]/45 line-through">
                      {formatINR(p.price)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFreebiePickerOpen(false);
                        triggerCelebration(`Free ${p.name.split(' ')[0]} Added!`, () =>
                          addFreebieToCart(p),
                        );
                      }}
                      className="mt-2 h-8 rounded-lg bg-[#FF6A1F] text-xs font-semibold text-white hover:bg-[#E25711]"
                    >
                      Add for ₹0
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ShopShell>
  );
}
