import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Leaf,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShoppingBasket,
  User,
  X,
} from 'lucide-react';
import { api } from '../api';
import { Supermarket3D } from '../components/Supermarket3D';
import {
  CategoryPreviewPanel,
  FeatureShowcasePanel,
} from '../components/VirtualStorePanels';
import type { FeatureId } from '../components/supermarket/characters';
import type { Category, Product, PublicUser } from '../types';

interface LandingPageProps {
  categories: Category[];
  loadError: string;
  customerUser: PublicUser | null;
  onOpenAccount: () => void;
}

const ABOUT_PILLARS = [
  {
    id: 'freshness',
    step: '01',
    badge: 'Picked 6 AM',
    title: 'Farm-Direct Freshness',
    summary:
      'Produce, herbs, and chilled dairy arrive daily from partner farms and are quality-checked every morning.',
    cta: 'Shop Produce',
    to: '/category/vegetables',
    icon: Leaf,
  },
  {
    id: 'delivery',
    step: '02',
    badge: '2–4 hrs',
    title: 'Same-Day Local Delivery',
    summary:
      'Packed fresh from our neighbourhood store with insulated crates so greens stay crisp and milk stays cold.',
    cta: 'Explore Store',
    to: '/catalog',
    icon: Clock,
  },
  {
    id: 'aisles',
    step: '03',
    badge: '10 Aisles',
    title: '10 Everyday Aisles',
    summary:
      'Vegetables, fruits, dairy, rice, pulses, spices, snacks, and pantry essentials curated in one clean store.',
    cta: 'Browse Aisles',
    to: '/categories',
    icon: ShoppingBasket,
  },
];

const AISLE_CHIPS = ['Produce', 'Dairy', 'Spices', 'Grains', 'Fruits', 'Snacks'];

export function LandingPage({
  categories,
  loadError,
  customerUser,
  onOpenAccount,
}: LandingPageProps) {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeInfoModal, setActiveInfoModal] = useState<'about' | 'contact' | null>(null);
  const [promoCardVisible, setPromoCardVisible] = useState(true);
  const [pillarsVisible, setPillarsVisible] = useState(false);
  const pillarsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pillarsRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setPillarsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPillarsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleCardPointerMove = useCallback((e: ReactMouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${((0.5 - py) * 7).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((px - 0.5) * 7).toFixed(2)}deg`);
    el.style.setProperty('--lift', '-6px');
  }, []);

  const handleCardPointerLeave = useCallback((e: ReactMouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--lift', '0px');
  }, []);

  // Exclusive floating panel state — never overlap category & feature panels
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<FeatureId | null>(null);
  const [externalFocus, setExternalFocus] = useState<{
    type: 'category' | 'feature' | 'reset';
    id?: string;
    nonce: number;
  } | null>(null);

  // Real backend API state for clicked category preview
  const [previewProducts, setPreviewProducts] = useState<Product[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const selectedCategory =
    categories.find((c) => c.id === selectedCategoryId) || null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const fetchCategoryPreview = useCallback(async (categoryId: string) => {
    setPreviewLoading(true);
    setPreviewError('');
    setPreviewProducts([]);
    try {
      const res = await api.getProductsByCategory({ categoryId });
      setPreviewProducts(res.products || []);
    } catch (err) {
      setPreviewError(
        err instanceof Error ? err.message : 'Unable to load products for this aisle.',
      );
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const handleSelectCategory = useCallback(
    (categoryId: string) => {
      setSelectedFeatureId(null);
      setSelectedCategoryId(categoryId);
      fetchCategoryPreview(categoryId);
    },
    [fetchCategoryPreview],
  );

  const handleSelectFeature = useCallback((featureId: FeatureId) => {
    setSelectedCategoryId(null);
    setSelectedFeatureId(featureId);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedCategoryId(null);
    setSelectedFeatureId(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClearSelection();
        setActiveInfoModal(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClearSelection]);

  return (
    <div id="top" className="min-h-screen w-full overflow-x-clip bg-[#012B29] text-[#F3EBDD]">
      {/* 1. Minimal Full-Width Floating Top Navbar */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
          scrolled || mobileMenuOpen
            ? 'border-b border-[#F3EBDD]/14 bg-[#013230]/94 shadow-md backdrop-blur-md'
            : 'bg-gradient-to-b from-[#012422]/78 via-[#012422]/32 to-transparent'
        }`}
      >
        <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-8">
          {/* Left: Wordmark (flush-left) */}
          <button
            type="button"
            onClick={() => {
              handleClearSelection();
              setExternalFocus({ type: 'reset', nonce: Date.now() });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex h-10 shrink-0 items-center gap-2 justify-self-start whitespace-nowrap font-display text-xl font-bold tracking-tight text-white transition-opacity hover:opacity-90"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF6A1F]" aria-hidden="true" />
            <span>GoldenHive</span>
          </button>

          {/* Center (Desktop/Laptop): Mathematically dead-center pill nav */}
          <nav
            aria-label="Primary"
            className={`hidden h-10 items-center gap-1 justify-self-center rounded-full px-1.5 transition-all md:flex ${
              scrolled
                ? 'border border-[#F3EBDD]/14 bg-[#012422]/45'
                : 'border border-[#F3EBDD]/20 bg-[#012B29]/60 shadow-sm backdrop-blur-md'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveInfoModal('about')}
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium text-[#F3EBDD]/92 transition-colors hover:bg-[#F3EBDD]/12 hover:text-[#FF8A4C]"
            >
              About
            </button>
            <Link
              to="/catalog"
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium text-[#F3EBDD]/92 transition-colors hover:bg-[#F3EBDD]/12 hover:text-[#FF8A4C]"
            >
              Products
            </Link>
            <button
              type="button"
              onClick={() => setActiveInfoModal('contact')}
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium text-[#F3EBDD]/92 transition-colors hover:bg-[#F3EBDD]/12 hover:text-[#FF8A4C]"
            >
              Contact
            </button>
          </nav>

          {/* Right: Enter Shopping → then Profile / Sign in (flush-right, uniform h-10) */}
          <div className="flex shrink-0 items-center gap-2 justify-self-end sm:gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/catalog')}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF6A1F] px-4 text-xs font-semibold text-[#F3EBDD] shadow-lg transition-colors hover:bg-[#E25711] active:scale-[0.98] sm:h-10 sm:px-5"
            >
              <span>Enter Shopping</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={customerUser ? `Account for ${customerUser.name}` : 'Sign in or open account'}
              className="hidden h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#F3EBDD]/32 bg-[#013230]/55 px-4 text-xs font-semibold text-[#F3EBDD] backdrop-blur-sm transition-colors hover:border-[#F3EBDD] hover:bg-[#013230]/88 md:inline-flex"
            >
              {customerUser ? (
                <>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF6A1F] font-mono text-[10px] font-bold text-[#FAF6EE]">
                    {customerUser.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('')}
                  </span>
                  <span className="max-w-[96px] truncate">{customerUser.name.split(' ')[0]}</span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4 shrink-0" />
                  <span>Sign in</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F3EBDD]/30 bg-[#013230]/65 text-[#F3EBDD] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#F3EBDD]/12 bg-[#013230]/96 px-5 py-4 backdrop-blur-md md:hidden">
            <nav className="flex flex-col gap-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveInfoModal('about');
                }}
                className="rounded-lg px-2 py-2.5 text-left text-[#F3EBDD] hover:bg-[#F3EBDD]/10"
              >
                About
              </button>
              <Link
                to="/catalog"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2 py-2.5 text-left text-[#F3EBDD] hover:bg-[#F3EBDD]/10"
              >
                Products
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveInfoModal('contact');
                }}
                className="rounded-lg px-2 py-2.5 text-left text-[#F3EBDD] hover:bg-[#F3EBDD]/10"
              >
                Contact
              </button>
              <div className="my-1.5 border-t border-[#F3EBDD]/12" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAccount();
                }}
                className="rounded-lg px-2 py-2.5 text-left text-[#F3EBDD] hover:bg-[#F3EBDD]/10"
              >
                {customerUser ? `Account (${customerUser.name.split(' ')[0]})` : 'Login / Sign Up'}
              </button>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 2. Completely Unobstructed Full-Screen 3D Market Hero */}
        <section
          id="virtual-store"
          className="relative min-h-screen w-full overflow-hidden bg-[#012B29]"
        >
          {categories.length > 0 ? (
            <Supermarket3D
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              selectedFeatureId={selectedFeatureId}
              onSelectCategory={handleSelectCategory}
              onSelectFeature={handleSelectFeature}
              onClearSelection={handleClearSelection}
              fullViewport
              externalFocus={externalFocus}
            />
          ) : (
            <div className="flex min-h-screen w-full flex-col items-center justify-center px-6 text-center">
              <p className="font-display text-2xl font-bold text-[#F3EBDD]">GoldenHive Market</p>
              <p className="mt-2 text-sm text-[#F3EBDD]/72">
                {loadError || 'Preparing the virtual supermarket...'}
              </p>
            </div>
          )}

          {/* Dismissible Bottom-Right Orange Perk Card (Desktop only) */}
          {promoCardVisible && !selectedCategory && !selectedFeatureId && (
            <aside
              aria-label="First order offer"
              className="absolute bottom-4 right-5 z-20 hidden w-60 flex-col justify-between rounded-2xl bg-[#FF6A1F] p-4 text-white shadow-[0_14px_36px_rgba(1,24,22,0.42)] lg:flex"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-mono text-[10px] font-semibold tracking-wider uppercase text-white/85">
                  New Shopper Perk
                </p>
                <button
                  type="button"
                  aria-label="Dismiss first order offer"
                  onClick={() => setPromoCardVisible(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-black/15 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 font-display text-lg font-bold leading-snug">
                Get ₹50 off your 1st order
              </p>
              <button
                type="button"
                onClick={onOpenAccount}
                className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-white text-xs font-bold text-[#013230] transition-colors hover:bg-[#F3EBDD]"
              >
                <span>Sign up</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#FF6A1F]" />
              </button>
            </aside>
          )}

          {/* Exclusive Floating Panel: Category Preview OR Feature Showcase */}
          {selectedCategory && (
            <CategoryPreviewPanel
              category={selectedCategory}
              products={previewProducts}
              loading={previewLoading}
              error={previewError}
              onClose={handleClearSelection}
              onViewAll={(cat) => navigate(`/category/${encodeURIComponent(cat.slug)}`)}
            />
          )}

          {!selectedCategory && selectedFeatureId && (
            <FeatureShowcasePanel
              featureId={selectedFeatureId}
              onClose={handleClearSelection}
              onStartShopping={() => navigate('/catalog')}
              onTrackOrder={() => navigate('/track')}
            />
          )}
        </section>

        {/* 3. Full-Width Cream Value & CTA Band */}
        <section className="w-full border-t border-[#013230]/10 bg-[#F3EBDD] px-4 py-16 text-[#013230] sm:px-6 lg:px-8 lg:py-20">
          <div className="w-full space-y-12">
            {/* Section Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF6A1F]">
                  The GoldenHive Promise
                </p>
                <h2 className="mt-2 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight text-[#013230]">
                  Freshly curated, delivered right.
                </h2>
              </div>
              <p className="max-w-[40ch] text-sm leading-relaxed text-[#013230]/68">
                Every basket moves directly from morning farm crates to your doorstep in insulated packs.
              </p>
            </div>

            {/* Unique Animated Interactive Pillar Cards */}
            <div
              ref={pillarsRef}
              className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6"
            >
              {ABOUT_PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                const isDark = pillar.id === 'delivery';
                return (
                  <Link
                    key={pillar.id}
                    to={pillar.to}
                    onMouseMove={handleCardPointerMove}
                    onMouseLeave={handleCardPointerLeave}
                    style={{
                      transitionDelay: pillarsVisible ? `${idx * 110}ms` : '0ms',
                    }}
                    className={`pillar-card group flex min-h-[290px] flex-col justify-between rounded-3xl border p-6 sm:p-7 ${
                      isDark
                        ? 'pillar-card-dark border-[#013230] bg-[#013230] text-[#F3EBDD] shadow-[0_14px_34px_rgba(1,50,48,0.18)] hover:border-[#FF6A1F]/70 hover:shadow-[0_22px_48px_rgba(1,50,48,0.28)]'
                        : 'border-[#013230]/12 bg-[#FAF6EE] text-[#013230] shadow-[0_8px_24px_rgba(1,50,48,0.06)] hover:border-[#FF6A1F]/55 hover:shadow-[0_20px_42px_rgba(1,50,48,0.14)]'
                    } ${
                      pillarsVisible
                        ? 'translate-y-0 scale-100 opacity-100'
                        : 'translate-y-7 scale-[0.97] opacity-0'
                    }`}
                  >
                    {/* Oversized subtle watermark numeral */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -right-2 -top-3 select-none font-display text-[88px] font-bold leading-none transition-transform duration-500 group-hover:scale-110 group-hover:-translate-x-1 ${
                        isDark ? 'text-[#F3EBDD]/[0.06]' : 'text-[#013230]/[0.05]'
                      }`}
                    >
                      {pillar.step}
                    </span>

                    <div className="relative z-10">
                      {/* Top row: Icon halo + live animated badge */}
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`animate-pillar-bob relative inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-4deg] ${
                            isDark
                              ? 'bg-[#FF6A1F] text-[#FAF6EE] shadow-[0_8px_22px_rgba(255,106,31,0.35)]'
                              : 'bg-[#013230] text-[#FF6A1F] shadow-[0_8px_20px_rgba(1,50,48,0.16)]'
                          }`}
                          style={{ animationDelay: `${idx * 0.6}s` }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                            isDark
                              ? 'border border-[#FF6A1F]/40 bg-[#FF6A1F]/16 text-[#FF9B66]'
                              : 'border border-[#013230]/12 bg-[#F3EBDD] text-[#013230]/80'
                          }`}
                        >
                          {pillar.id === 'freshness' && (
                            <span className="relative flex h-2 w-2" aria-hidden="true">
                              <span className="animate-pillar-pulse-ring absolute inset-0 rounded-full bg-[#22C55E]" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#16A34A]" />
                            </span>
                          )}
                          <span>{pillar.badge}</span>
                        </span>
                      </div>

                      <h3
                        className={`mt-6 font-display text-xl font-bold leading-snug sm:text-[22px] ${
                          isDark ? 'text-[#F3EBDD]' : 'text-[#013230]'
                        }`}
                      >
                        {pillar.title}
                      </h3>
                      <p
                        className={`mt-2 text-sm leading-relaxed ${
                          isDark ? 'text-[#F3EBDD]/78' : 'text-[#013230]/72'
                        }`}
                      >
                        {pillar.summary}
                      </p>
                    </div>

                    {/* Unique micro-visual per card */}
                    <div className="relative z-10 mt-6 space-y-4">
                      {pillar.id === 'freshness' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between font-mono text-[10px] font-medium text-[#013230]/58">
                            <span>Harvest check</span>
                            <span className="font-semibold text-[#15803D]">100% Fresh</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#013230]/10">
                            <div className="h-full w-4/5 origin-left rounded-full bg-gradient-to-r from-[#16A34A] via-[#65A30D] to-[#FF6A1F] transition-all duration-700 ease-out group-hover:w-full" />
                          </div>
                        </div>
                      )}

                      {pillar.id === 'delivery' && (
                        <div className="space-y-2">
                          <div className="relative h-1.5 w-full rounded-full bg-[#F3EBDD]/15">
                            <div className="absolute inset-y-0 left-0 w-full rounded-full bg-gradient-to-r from-[#FF6A1F]/40 via-[#FF6A1F] to-[#F3EBDD]/60" />
                            <span
                              aria-hidden="true"
                              className="animate-pillar-route-dot absolute top-1/2 h-3 w-3 rounded-full border-2 border-[#013230] bg-[#FAF6EE] shadow-[0_0_12px_rgba(255,106,31,0.9)]"
                            />
                          </div>
                          <div className="flex items-center justify-between font-mono text-[10px] text-[#F3EBDD]/68">
                            <span>Store</span>
                            <span>Packed</span>
                            <span className="font-semibold text-[#FF8A4C]">Your Door</span>
                          </div>
                        </div>
                      )}

                      {pillar.id === 'aisles' && (
                        <div className="flex flex-wrap gap-1.5">
                          {AISLE_CHIPS.map((chip, chipIdx) => (
                            <span
                              key={chip}
                              style={{ transitionDelay: `${chipIdx * 40}ms` }}
                              className="rounded-lg border border-[#013230]/10 bg-[#F3EBDD]/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#013230]/80 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[#FF6A1F]/40 group-hover:bg-[#FF6A1F]/10 group-hover:text-[#013230]"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}

                      <div
                        className={`flex items-center justify-between border-t pt-3.5 text-xs font-semibold ${
                          isDark
                            ? 'border-[#F3EBDD]/14 text-[#F3EBDD]'
                            : 'border-[#013230]/10 text-[#013230]'
                        }`}
                      >
                        <span className="transition-colors group-hover:text-[#FF6A1F]">
                          {pillar.cta}
                        </span>
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all duration-300 group-hover:translate-x-1 ${
                            isDark
                              ? 'bg-[#F3EBDD]/12 text-[#FF8A4C] group-hover:bg-[#FF6A1F] group-hover:text-[#FAF6EE]'
                              : 'bg-[#013230]/8 text-[#013230] group-hover:bg-[#FF6A1F] group-hover:text-[#FAF6EE]'
                          }`}
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Primary CTA */}
            <div className="flex flex-col items-center rounded-3xl bg-[#013230] px-6 py-14 text-center text-[#F3EBDD] shadow-[0_16px_38px_rgba(1,50,48,0.14)] sm:px-10 lg:py-16">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF8A4C]">
                Same-Day Local Delivery
              </p>
              <h2 className="mt-3 text-balance font-display text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-tight text-[#F3EBDD]">
                Ready to Fill Your Basket?
              </h2>
              <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-[#F3EBDD]/78 sm:text-base">
                Shop fresh produce, chilled A2 dairy, and everyday masala delivered right to your door.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/catalog')}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#FF6A1F] px-8 text-sm font-semibold text-[#F3EBDD] shadow-md transition-colors hover:bg-[#E25711]"
                >
                  <span>Start Shopping</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link
                  to="/offers"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#F3EBDD]/30 bg-[#F3EBDD]/6 px-7 text-sm font-semibold text-[#F3EBDD] transition-colors hover:border-[#F3EBDD] hover:bg-[#F3EBDD]/12"
                >
                  View Offers
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4. Full-Width Deep-Teal Footer */}
      <footer className="border-t border-[#F3EBDD]/10 bg-[#012422] py-10 text-[#F3EBDD]">
        <div className="flex w-full flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <span className="inline-flex items-center gap-2 font-display text-lg font-bold">
              <span className="h-2 w-2 rounded-full bg-[#FF6A1F]" aria-hidden="true" />
              <span>GoldenHive Supermarket</span>
            </span>
            <p className="mt-1 text-xs text-[#F3EBDD]/62">
              Fresh taste from farm to aisle · Open Daily 6 AM – 11 PM
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#F3EBDD]/78 sm:gap-6">
            <button
              type="button"
              onClick={() => setActiveInfoModal('about')}
              className="transition-colors hover:text-[#FF6A1F]"
            >
              About
            </button>
            <Link to="/catalog" className="transition-colors hover:text-[#FF6A1F]">
              Products
            </Link>
            <button
              type="button"
              onClick={() => setActiveInfoModal('contact')}
              className="transition-colors hover:text-[#FF6A1F]"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="transition-colors hover:text-[#FF6A1F]"
            >
              Track Order
            </button>
          </div>
          <p className="text-xs text-[#F3EBDD]/55">© 2026 GoldenHive Supermarket</p>
        </div>
      </footer>

      {/* About GoldenHive Slide-Over Modal */}
      {activeInfoModal === 'about' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About GoldenHive"
          className="fixed inset-0 z-[60] flex justify-end bg-[#012422]/65 backdrop-blur-[2px]"
          onClick={() => setActiveInfoModal(null)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-[#013230] p-6 text-[#F3EBDD] shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[#F3EBDD]/12 pb-5">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF6A1F]">
                    About GoldenHive
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#F3EBDD]">
                    Fresh taste from farm to aisle.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInfoModal(null)}
                  aria-label="Close About panel"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F3EBDD]/20 text-[#F3EBDD] transition-colors hover:bg-[#F3EBDD]/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-[#F3EBDD]/82">
                GoldenHive brings together the tactile joy of walking through a modern
                neighbourhood supermarket with the ease of same-day local delivery.
              </p>

              <div className="mt-6 space-y-4">
                {ABOUT_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className="font-display text-base font-bold text-[#F3EBDD]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#F3EBDD]/76">
                        {item.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveInfoModal(null);
                navigate('/catalog');
              }}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FF6A1F] text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711]"
            >
              <span>Browse Fresh Aisles</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}

      {/* Contact GoldenHive Slide-Over Modal */}
      {activeInfoModal === 'contact' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact GoldenHive"
          className="fixed inset-0 z-[60] flex justify-end bg-[#012422]/65 backdrop-blur-[2px]"
          onClick={() => setActiveInfoModal(null)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-[#013230] p-6 text-[#F3EBDD] shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[#F3EBDD]/12 pb-5">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF6A1F]">
                    Contact Support
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#F3EBDD]">
                    We&apos;re here to help daily.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInfoModal(null)}
                  aria-label="Close Contact panel"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F3EBDD]/20 text-[#F3EBDD] transition-colors hover:bg-[#F3EBDD]/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 space-y-3.5">
                <a
                  href="tel:+919876543210"
                  className="flex items-start gap-3.5 rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4 transition-colors hover:border-[#FF6A1F]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                    <Phone className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/60">
                      Phone Order Desk
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#F3EBDD]">
                      +91 98765 43210
                    </p>
                  </div>
                </a>

                <div className="flex items-start gap-3.5 rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/60">
                      WhatsApp Support
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#F3EBDD]">
                      +91 98765 43211
                    </p>
                    <p className="mt-0.5 text-xs text-[#F3EBDD]/70">
                      Live order alerts &amp; quick basket replacements
                    </p>
                  </div>
                </div>

                <a
                  href="mailto:care@goldenhive.market"
                  className="flex items-start gap-3.5 rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4 transition-colors hover:border-[#FF6A1F]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/60">
                      Email
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#F3EBDD]">
                      care@goldenhive.market
                    </p>
                  </div>
                </a>

                <div className="flex items-start gap-3.5 rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/60">
                      Store Hours
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#F3EBDD]">
                      Open Daily · 6:00 AM – 11:00 PM
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 rounded-2xl border border-[#F3EBDD]/12 bg-[#012B29] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/60">
                      Store Address
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#F3EBDD]/82">
                      42 Indiranagar 100 Feet Road, Bengaluru 560038
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveInfoModal(null);
                navigate('/catalog');
              }}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FF6A1F] text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711]"
            >
              <span>Enter Shopping</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
