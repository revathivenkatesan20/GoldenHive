import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock, Leaf, Loader2, ShieldCheck, Truck } from 'lucide-react';
import type { CatalogResponse } from '../api';
import { useCart } from '../context/CartContext';
import type { Product, PublicUser } from '../types';
import { MarketImage } from '../components/MarketImage';
import { ProductCard } from '../components/ProductCard';
import { ShopShell } from '../components/ShopShell';

interface CatalogPageProps {
  catalog: CatalogResponse | null;
  loadError: string;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

const DAILY_ESSENTIAL_IDS = [
  'prod-heirloom-tomato',
  'prod-farm-milk',
  'prod-basmati-rice',
  'prod-turmeric',
  'prod-nagpur-oranges',
  'prod-toor-dal',
];

const INITIAL_BATCH = 12;
const BATCH_STEP = 6;

export function CatalogPage({
  catalog,
  loadError,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: CatalogPageProps) {
  const navigate = useNavigate();
  const { applyCouponAndOpen } = useCart();
  const essentialsRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadTimerRef = useRef<number | null>(null);

  const categories = catalog?.categories || [];
  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );
  const freeThreshold = catalog?.delivery.freeThreshold ?? 599;

  // Dynamic rotating hero highlight stack state
  const [activeHighlight, setActiveHighlight] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  const heroHighlights = useMemo(
    () => [
      {
        id: 'fresh-basket',
        caption: 'Fresh Daily Groceries',
        tag: 'Same-Day',
        image: '/src/assets/images/hero_grocery_bag_1798005924976.jpg',
        alt: 'Fresh canvas grocery basket filled with vegetables, citrus, herbs, and milk',
        onClick: () =>
          essentialsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        id: 'produce',
        caption: 'Morning Farm Produce',
        tag: 'Handpicked',
        image: '/src/assets/images/cat_fresh_produce_1797956865080.jpg',
        alt: 'Crisp farm-fresh tomatoes, greens, and seasonal produce',
        onClick: () => navigate('/category/vegetables'),
      },
      {
        id: 'spices',
        caption: 'Aromatic Spices & Masala',
        tag: 'Save ₹50',
        image: '/src/assets/images/cat_masala_spices_1797956864148.jpg',
        alt: 'Colorful Indian masala spices and turmeric in bowls',
        onClick: () => applyCouponAndOpen('HIVE50'),
      },
      {
        id: 'dairy',
        caption: 'Chilled A2 Dairy & Staples',
        tag: `Free ₹${freeThreshold}+`,
        image: '/src/assets/images/prod_a2_milk_1798003772029.jpg',
        alt: 'Chilled glass bottle of fresh A2 farm milk',
        onClick: () => navigate('/category/dairy'),
      },
    ],
    [applyCouponAndOpen, freeThreshold, navigate],
  );

  useEffect(() => {
    if (heroPaused) return;
    const id = window.setInterval(() => {
      setActiveHighlight((prev) => (prev + 1) % heroHighlights.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [heroHighlights.length, heroPaused]);

  // Products tabbed filter + infinite scroll batch state
  const [selectedTabSlug, setSelectedTabSlug] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_BATCH);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const filteredProducts = useMemo(() => {
    if (selectedTabSlug === 'all') return activeProducts;
    const activeCat = categories.find((c) => c.slug === selectedTabSlug);
    if (!activeCat) return activeProducts;
    return activeProducts.filter((p) => p.categoryId === activeCat.id);
  }, [activeProducts, categories, selectedTabSlug]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );

  const hasMore = visibleCount < filteredProducts.length;

  useEffect(() => {
    setVisibleCount(INITIAL_BATCH);
    setIsLoadingMore(false);
    if (loadTimerRef.current) {
      window.clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
  }, [selectedTabSlug]);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || isLoadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        setIsLoadingMore(true);
        loadTimerRef.current = window.setTimeout(() => {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + BATCH_STEP));
          setIsLoadingMore(false);
          loadTimerRef.current = null;
        }, 420);
      },
      { rootMargin: '180px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, filteredProducts.length]);

  const dailyEssentials = useMemo(() => {
    const byId = new Map(activeProducts.map((p) => [p.id, p]));
    const picked = DAILY_ESSENTIAL_IDS.map((id) => byId.get(id)).filter(
      (p): p is Product => Boolean(p),
    );
    if (picked.length >= 6) return picked.slice(0, 6);
    const seen = new Set(picked.map((p) => p.id));
    return [...picked, ...activeProducts.filter((p) => !seen.has(p.id))].slice(0, 6);
  }, [activeProducts]);

  const findThumb = (id: string, fallbackIdx: number) =>
    activeProducts.find((p) => p.id === id)?.imageUrl || activeProducts[fallbackIdx]?.imageUrl || '';

  const promoCards = useMemo(
    () => [
      {
        id: 'save-50',
        kicker: 'FLAT SAVER',
        title: 'Save ₹50',
        caption: 'Orders above ₹300 · HIVE50',
        bg: 'border border-[#013230]/12 bg-[#FAF6EE] text-[#013230]',
        thumb: findThumb('prod-roasted-cashews', 0),
        thumbAlt: 'Dry-roasted masala cashews',
        onClick: () => applyCouponAndOpen('HIVE50'),
      },
      {
        id: 'discount-15',
        kicker: 'REWARD COUPON',
        title: '15% Off',
        caption: '1st order perk · FIRST15',
        bg: 'bg-[#FF6A1F] text-[#F3EBDD]',
        thumb: findThumb('prod-turmeric', 1),
        thumbAlt: 'Organic Lakadong turmeric spice',
        onClick: () => applyCouponAndOpen('FIRST15'),
      },
      {
        id: 'upto-50',
        kicker: 'FARM FRESH',
        title: 'Up to 50%',
        caption: 'Morning produce bundles',
        bg: 'bg-[#013230] text-[#F3EBDD]',
        thumb: findThumb('prod-nagpur-oranges', 2),
        thumbAlt: 'Juicy Nagpur mandarin oranges',
        onClick: () => navigate('/category/fruits'),
      },
      {
        id: 'free-delivery',
        kicker: 'EXPRESS LOCAL',
        title: 'Free Delivery',
        caption: `On baskets ₹${freeThreshold}+`,
        bg: 'border border-[#013230]/12 bg-[#EAE0CE] text-[#013230]',
        thumb: findThumb('prod-farm-milk', 3),
        thumbAlt: 'A2 glass bottle farm milk',
        onClick: () => navigate('/rewards'),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProducts, freeThreshold, applyCouponAndOpen, navigate],
  );

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-8 sm:space-y-10">
        {loadError && (
          <div className="rounded-xl border border-[#FF6A1F]/40 bg-[#FAF6EE] px-4 py-3 text-xs font-medium text-[#013230]">
            {loadError}
          </div>
        )}

        {/* 1. Dynamic Full-Width Deep Teal Hero Banner (Isolated z-10 stacking context under z-50 navbar) */}
        <section
          aria-label="Welcome to GoldenHive"
          className="isolate relative z-10 overflow-hidden rounded-3xl border border-[#013230]/15 bg-[#013230] text-[#F3EBDD] shadow-[0_14px_34px_rgba(1,50,48,0.12)]"
        >
          {/* Subtle ambient radial glow for depth without clutter */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FF6A1F]/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-[#0A5A56]/45 blur-3xl"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-12 lg:gap-10 lg:px-12 lg:py-11">
            {/* Left Side: Crisp Headline + Subtitle + Action Buttons + Trust Strip */}
            <div className="flex flex-col items-start gap-5 text-left lg:col-span-7">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6A1F]/35 bg-[#FF6A1F]/12 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#FF8A4C]">
                  <Clock className="h-3 w-3" />
                  Express Local Delivery
                </span>
                <h1 className="mt-3 text-balance font-display text-[clamp(2rem,3.6vw,3.2rem)] font-bold leading-[1.08] tracking-tight text-[#F3EBDD]">
                  Fresh groceries, same-day delivery
                </h1>
                <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-[#F3EBDD]/82 sm:text-[15px]">
                  Handpicked produce, chilled A2 dairy, and everyday masala delivered straight to your door.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-start gap-3">
                <button
                  type="button"
                  onClick={() =>
                    essentialsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FF6A1F] px-6 text-sm font-semibold text-[#F3EBDD] shadow-sm transition-colors hover:bg-[#E25711] active:scale-[0.98]"
                >
                  <span>Shop Essentials</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link
                  to="/rewards"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#F3EBDD]/30 bg-[#F3EBDD]/5 px-5 text-sm font-semibold text-[#F3EBDD] transition-colors hover:border-[#F3EBDD]/70 hover:bg-[#F3EBDD]/12"
                >
                  Explore Rewards
                </Link>
              </div>

              {/* Compact Trust Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#F3EBDD]/12 pt-4 text-xs text-[#F3EBDD]/78">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span>Free delivery ₹{freeThreshold}+</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Leaf className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span>Morning farm produce</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span>Quality guaranteed</span>
                </span>
              </div>
            </div>

            {/* Right Side: Image-Led Rotating Card Stack (z-10, pauses on hover) */}
            <div
              className="relative z-10 flex flex-col items-center lg:col-span-5 lg:items-end"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
              onFocusCapture={() => setHeroPaused(true)}
              onBlurCapture={() => setHeroPaused(false)}
            >
              <div className="relative h-[222px] w-full max-w-[330px] pr-6 pb-5 sm:h-[242px] sm:max-w-[360px]">
                {heroHighlights.map((card, index) => {
                  const total = heroHighlights.length;
                  const offset = (index - activeHighlight + total) % total;

                  let layerClass =
                    'pointer-events-none z-0 -translate-x-4 -translate-y-2 -rotate-6 scale-[0.9] opacity-0';
                  if (offset === 0) {
                    layerClass =
                      'z-30 translate-x-0 translate-y-0 rotate-0 scale-100 opacity-100 shadow-[0_18px_38px_rgba(1,24,22,0.48)]';
                  } else if (offset === 1) {
                    layerClass =
                      'pointer-events-none z-20 translate-x-3.5 translate-y-2.5 rotate-[3.5deg] scale-[0.94] opacity-90 shadow-lg';
                  } else if (offset === 2) {
                    layerClass =
                      'pointer-events-none z-10 translate-x-7 translate-y-5 rotate-[7deg] scale-[0.88] opacity-65 shadow-md';
                  }

                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={offset === 0 ? card.onClick : () => setActiveHighlight(index)}
                      aria-hidden={offset !== 0}
                      tabIndex={offset === 0 ? 0 : -1}
                      className={`group absolute inset-x-0 top-0 mr-6 h-[196px] overflow-hidden rounded-2xl border-2 border-[#F3EBDD]/20 bg-[#05423F] text-left transition-all duration-500 ease-out sm:h-[214px] ${layerClass}`}
                    >
                      <img
                        src={card.image}
                        alt={card.alt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      {/* Subtle dark bottom gradient only for crisp caption pill readability */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#012422]/85 via-[#012422]/35 to-transparent"
                      />
                      {/* Minimal Bottom Caption Pill */}
                      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-xl bg-[#013230]/88 px-3 py-1.5 backdrop-blur-[2px]">
                        <span className="truncate text-xs font-semibold text-[#F3EBDD]">
                          {card.caption}
                        </span>
                        <span className="shrink-0 rounded-md bg-[#FF6A1F] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F3EBDD]">
                          {card.tag}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Clickable Highlight Dot Indicators */}
              <div
                role="tablist"
                aria-label="Highlight slides"
                className="mt-1 flex w-full max-w-[330px] items-center justify-center gap-2 pr-6 sm:max-w-[360px]"
              >
                {heroHighlights.map((card, index) => {
                  const isActive = index === activeHighlight;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show slide: ${card.caption}`}
                      onClick={() => setActiveHighlight(index)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        isActive
                          ? 'w-7 bg-[#FF6A1F]'
                          : 'w-2 bg-[#F3EBDD]/35 hover:bg-[#F3EBDD]/70'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Buy Again & Daily Essentials */}
        <section
          ref={essentialsRef}
          aria-label="Buy Again and Daily Essentials"
          className="scroll-mt-20 space-y-3.5"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#013230] sm:text-2xl">
                Buy Again &amp; Daily Essentials
              </h2>
              <p className="mt-0.5 text-xs text-[#013230]/62">
                Most reordered vegetables, dairy, rice, and spices
              </p>
            </div>
            <Link
              to="/categories"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#FF6A1F] transition-colors hover:text-[#E25711]"
            >
              <span>See more</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!catalog ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl bg-[#EAE0CE]" />
              ))}
            </div>
          ) : (
            <div className="no-scrollbar -mx-3.5 flex gap-3 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3.5 sm:overflow-visible sm:px-0 xl:grid-cols-6">
              {dailyEssentials.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onInspect={onInspectProduct}
                  className="w-[172px] shrink-0 sm:w-auto sm:shrink"
                />
              ))}
            </div>
          )}
        </section>

        {/* 3. Moving Offers Cards Strip (Continuous Infinite Marquee, Pause ONLY on Hover) */}
        <section aria-label="Exciting offers and milestone rewards" className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#013230] sm:text-2xl">
                Offers &amp; Milestone Rewards
              </h2>
              <p className="mt-0.5 text-xs text-[#013230]/62">
                Hover any card to pause and apply your deal instantly
              </p>
            </div>
            <Link
              to="/rewards"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#FF6A1F] transition-colors hover:text-[#E25711]"
            >
              <span>View Rewards</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="marquee-wrap relative overflow-hidden py-1">
            {/* Subtle cream edge masks for clean entrance/exit */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#F3EBDD] to-transparent sm:w-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#F3EBDD] to-transparent sm:w-10"
            />

            <div className="animate-offers-marquee flex w-max">
              {[0, 1].map((dupIdx) => (
                <div
                  key={dupIdx}
                  aria-hidden={dupIdx === 1}
                  className="flex shrink-0 gap-4 pr-4"
                >
                  {promoCards.map((card) => (
                    <button
                      key={`${dupIdx}-${card.id}`}
                      type="button"
                      tabIndex={dupIdx === 1 ? -1 : 0}
                      onClick={card.onClick}
                      className={`group flex w-[236px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl p-4 text-left transition-transform duration-150 hover:-translate-y-1 sm:w-[272px] sm:p-5 ${card.bg}`}
                    >
                      <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider opacity-75">
                          {card.kicker}
                        </span>
                        <h3 className="mt-1 font-display text-xl font-bold leading-tight sm:text-2xl">
                          {card.title}
                        </h3>
                        <p className="mt-1 text-xs leading-snug opacity-80">{card.caption}</p>
                      </div>

                      <div className="mt-4 h-24 w-full overflow-hidden rounded-2xl bg-[#F3EBDD]/20 sm:h-28">
                        <MarketImage
                          src={card.thumb}
                          alt={card.thumbAlt}
                          title={card.title}
                          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Weekly Best Selling & Full Catalog with Infinite Scroll */}
        <section aria-label="Weekly best selling items" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#013230] sm:text-2xl">
                Weekly Best Selling Items
              </h2>
              <p className="mt-0.5 text-xs text-[#013230]/62">
                Scroll down to automatically load more fresh stock
              </p>
            </div>
            <Link
              to="/categories"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#013230] transition-colors hover:bg-[#EAE0CE]"
            >
              <span>See all categories</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#FF6A1F]" />
            </Link>
          </div>

          {/* Filter Pill Tabs (All + Categories) */}
          <div
            role="tablist"
            aria-label="Filter products by category"
            className="no-scrollbar -mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedTabSlug === 'all'}
              onClick={() => setSelectedTabSlug('all')}
              className={`h-9 shrink-0 whitespace-nowrap rounded-xl px-4 text-xs font-semibold transition-colors ${
                selectedTabSlug === 'all'
                  ? 'bg-[#013230] text-[#F3EBDD]'
                  : 'bg-[#FAF6EE] text-[#013230]/75 ring-1 ring-[#013230]/12 hover:bg-[#EAE0CE] hover:text-[#013230]'
              }`}
            >
              All Products
            </button>
            {categories.map((cat) => {
              const active = cat.slug === selectedTabSlug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTabSlug(cat.slug)}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-xl px-4 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#013230] text-[#F3EBDD]'
                      : 'bg-[#FAF6EE] text-[#013230]/75 ring-1 ring-[#013230]/12 hover:bg-[#EAE0CE] hover:text-[#013230]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} onInspect={onInspectProduct} />
            ))}
          </div>

          {/* Infinite Scroll Sentinel & Status */}
          <div ref={sentinelRef} className="flex flex-col items-center justify-center pt-4">
            {hasMore ? (
              isLoadingMore ? (
                <div className="w-full space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-56 animate-pulse rounded-2xl border border-[#013230]/8 bg-[#EAE0CE]/75"
                      />
                    ))}
                  </div>
                  <div className="flex justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#013230]/15 bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#013230]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF6A1F]" />
                      <span>Loading more fresh items...</span>
                    </span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsLoadingMore(true);
                    loadTimerRef.current = window.setTimeout(() => {
                      setVisibleCount((prev) =>
                        Math.min(filteredProducts.length, prev + BATCH_STEP),
                      );
                      setIsLoadingMore(false);
                      loadTimerRef.current = null;
                    }, 260);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#013230]/18 bg-[#FAF6EE] px-5 text-xs font-semibold text-[#013230] transition-colors hover:border-[#013230] hover:bg-[#EAE0CE]"
                >
                  <span>Load more products</span>
                  <span className="font-mono text-[11px] text-[#FF6A1F] tabular-nums">
                    ({filteredProducts.length - visibleCount} left)
                  </span>
                </button>
              )
            ) : (
              filteredProducts.length > 0 && (
                <div className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-[#013230]/10 bg-[#FAF6EE] px-6 py-7 text-center">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#013230]">
                    <Check className="h-4 w-4 text-[#FF6A1F]" />
                    <span>You&apos;ve viewed all products</span>
                  </span>
                  <Link
                    to="/categories"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
                  >
                    <span>Browse All Categories</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )
            )}
          </div>
        </section>
      </div>
    </ShopShell>
  );
}
