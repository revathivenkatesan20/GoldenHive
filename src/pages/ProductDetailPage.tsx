import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { formatINR, type CatalogResponse } from '../api';
import { useCart } from '../context/CartContext';
import type { Product, PublicUser } from '../types';
import { HeartBurstButton } from '../components/HeartBurstButton';
import { MarketImage } from '../components/MarketImage';
import { ProductCard } from '../components/ProductCard';
import { ShopShell } from '../components/ShopShell';

interface ProductDetailPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

interface ReviewItem {
  id: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
}

const REVIEWS_STORAGE_KEY = 'goldenhive_reviews_v1';

const VIEW_MODES = [
  { id: 'front', label: 'Front View', imgClass: 'scale-100 origin-center' },
  { id: 'closeup', label: 'Close-Up', imgClass: 'scale-[1.45] origin-center' },
  { id: 'detail', label: 'Detail View', imgClass: 'scale-[1.28] origin-top-right' },
  { id: 'usage', label: 'Usage View', imgClass: 'scale-[1.22] origin-bottom-left' },
] as const;

function getDefaultReviews(product: Product): ReviewItem[] {
  return [
    {
      id: `${product.id}-r1`,
      author: 'Priya Menon',
      rating: 5,
      comment: `Fresh ${product.name.toLowerCase()} delivered crisp and cleanly packed with same-day delivery.`,
      createdAt: '2 days ago',
    },
    {
      id: `${product.id}-r2`,
      author: 'Karthik Rao',
      rating: 5,
      comment: `Great everyday value from the ${product.categoryName} aisle. Reordering again this week.`,
      createdAt: '5 days ago',
    },
    {
      id: `${product.id}-r3`,
      author: 'Ananya Verma',
      rating: 4,
      comment: `Good quality and neatly sealed pack. Slightly firmer stock would make it a full 5 stars.`,
      createdAt: '1 week ago',
    },
    {
      id: `${product.id}-r4`,
      author: 'Rohan Nair',
      rating: 4,
      comment: `Reliable freshness and accurate weight. Fits right into our weekly kitchen basket.`,
      createdAt: '2 weeks ago',
    },
  ];
}

function readStoredReviews(): Record<string, ReviewItem[]> {
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ReviewItem[]>) : {};
  } catch {
    return {};
  }
}

export function ProductDetailPage({
  catalog,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: ProductDetailPageProps) {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleFavourite, isFavourite } = useCart();

  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const product = useMemo(
    () => activeProducts.find((p) => p.id === id) || null,
    [activeProducts, id],
  );

  const category = useMemo(
    () => (catalog?.categories || []).find((c) => c.id === product?.categoryId) || null,
    [catalog?.categories, product?.categoryId],
  );

  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedViewIdx, setSelectedViewIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'reviews' | 'description'>('reviews');

  // Review state
  const [storedReviews, setStoredReviews] = useState<Record<string, ReviewItem[]>>(() =>
    readStoredReviews(),
  );
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);

  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate('/catalog');
    }
  };

  const handleShareLink = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setLinkCopied(true);
    window.dispatchEvent(new CustomEvent('goldenhive:toast', { detail: 'Product link copied' }));
    window.setTimeout(() => setLinkCopied(false), 1800);
  };

  useEffect(() => {
    setSelectedVariantIdx(0);
    setSelectedViewIdx(0);
    setQty(1);
    setActiveTab('reviews');
    setReviewFormOpen(false);
    setReviewError('');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [id]);

  useEffect(() => {
    if (customerUser?.name && !reviewAuthor) {
      setReviewAuthor(customerUser.name);
    }
  }, [customerUser?.name, reviewAuthor]);

  const productReviews = useMemo(() => {
    if (!product) return [];
    const custom = storedReviews[product.id] || [];
    return [...custom, ...getDefaultReviews(product)];
  }, [product, storedReviews]);

  const ratingStats = useMemo(() => {
    const total = productReviews.length;
    if (total === 0) {
      return { average: 0, counts: [0, 0, 0, 0, 0] };
    }
    const counts = [0, 0, 0, 0, 0]; // index 0 = 5-star, index 4 = 1-star
    let sum = 0;
    for (const r of productReviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      sum += clamped;
      counts[5 - clamped] += 1;
    }
    return {
      average: sum / total,
      counts,
    };
  }, [productReviews]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = activeProducts.filter(
      (p) => p.categoryId === product.categoryId && p.id !== product.id,
    );
    const others = activeProducts.filter(
      (p) => p.categoryId !== product.categoryId && p.id !== product.id,
    );
    return [...sameCategory, ...others].slice(0, 6);
  }, [activeProducts, product]);

  const handleSubmitReview = (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    const cleanAuthor = reviewAuthor.trim() || 'Verified Shopper';
    const cleanComment = reviewComment.trim();
    if (cleanComment.length < 8) {
      setReviewError('Please write at least a short sentence about this product.');
      return;
    }
    const nextItem: ReviewItem = {
      id: `rev-${Date.now()}`,
      author: cleanAuthor,
      rating: reviewRating,
      comment: cleanComment,
      createdAt: 'Just now',
    };
    const nextMap = {
      ...storedReviews,
      [product.id]: [nextItem, ...(storedReviews[product.id] || [])],
    };
    setStoredReviews(nextMap);
    try {
      window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // Ignore storage quota errors
    }
    setReviewComment('');
    setReviewRating(5);
    setReviewError('');
    setReviewFormOpen(false);
    window.dispatchEvent(new CustomEvent('goldenhive:toast', { detail: 'Review posted!' }));
  };

  if (!catalog) {
    return (
      <ShopShell
        products={[]}
        customerUser={customerUser}
        onOpenCart={onOpenCart}
        onOpenAccount={onOpenAccount}
        onInspectProduct={onInspectProduct}
      >
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="aspect-[4/3] animate-pulse rounded-3xl bg-[#EAE0CE] md:col-span-6" />
          <div className="space-y-4 md:col-span-6">
            <div className="h-6 w-28 animate-pulse rounded-lg bg-[#EAE0CE]" />
            <div className="h-10 w-3/4 animate-pulse rounded-lg bg-[#EAE0CE]" />
            <div className="h-8 w-40 animate-pulse rounded-lg bg-[#EAE0CE]" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-[#EAE0CE]" />
          </div>
        </div>
      </ShopShell>
    );
  }

  if (!product) {
    return (
      <ShopShell
        products={activeProducts}
        customerUser={customerUser}
        onOpenCart={onOpenCart}
        onOpenAccount={onOpenAccount}
        onInspectProduct={onInspectProduct}
      >
        <div className="rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] px-6 py-16 text-center">
          <h1 className="font-display text-2xl font-bold text-[#013230]">Product not found</h1>
          <p className="mt-2 text-sm text-[#013230]/68">
            This item may have been removed or renamed. Explore fresh stock across our aisles.
          </p>
          <Link
            to="/catalog"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Shopping</span>
          </Link>
        </div>
      </ShopShell>
    );
  }

  const variants =
    product.variants.length > 0
      ? product.variants
      : [
          {
            label: 'Standard',
            price: product.price,
            originalPrice: product.originalPrice,
            stock: product.stock,
          },
        ];
  const activeVariant = variants[Math.min(selectedVariantIdx, variants.length - 1)];
  const price = activeVariant.price;
  const origPrice = activeVariant.originalPrice;
  const stock = activeVariant.stock;
  const discount = origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0;
  const fav = isFavourite(product.id);
  const currentView = VIEW_MODES[selectedViewIdx] || VIEW_MODES[0];

  const handleBuyNow = () => {
    if (stock < 1) return;
    addToCart(product, activeVariant.label, qty);
    onOpenCart();
  };

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-10">
        {/* Top Navigation Bar: Back Arrow Button + Breadcrumb + Share */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={handleGoBack}
              aria-label="Go back"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>

            <span className="hidden h-5 w-px bg-[#013230]/15 sm:inline-block" aria-hidden="true" />

            <nav
              aria-label="Breadcrumb"
              className="hidden min-w-0 items-center gap-2 text-xs text-[#013230]/62 sm:flex"
            >
              <Link to="/catalog" className="shrink-0 transition-colors hover:text-[#013230]">
                Home
              </Link>
              <span>/</span>
              <Link
                to={`/category/${encodeURIComponent(category?.slug || 'all')}`}
                className="shrink-0 transition-colors hover:text-[#013230]"
              >
                {product.categoryName}
              </Link>
              <span>/</span>
              <span className="truncate font-semibold text-[#013230]">{product.name}</span>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleShareLink}
            aria-label="Copy link to share product"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
          >
            {linkCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-[#013230]/70" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>

        {/* Main 2-Column Product Showcase */}
        <section className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Multi-View Image Gallery */}
          <div className="space-y-3 lg:col-span-6">
            <div className="relative aspect-[4/3] w-full">
              <div className="h-full w-full overflow-hidden rounded-3xl border border-[#013230]/12 bg-[#FAF6EE]">
                <MarketImage
                  src={product.imageUrl}
                  alt={`${product.name} - ${currentView.label}`}
                  title={product.name}
                  category={product.categoryName}
                  className={`h-full w-full transition-transform duration-500 ease-out ${currentView.imgClass}`}
                />
              </div>

              {discount > 0 && (
                <span className="pointer-events-none absolute left-4 top-4 rounded-lg bg-[#FF6A1F] px-2.5 py-1 font-mono text-xs font-bold text-[#F3EBDD]">
                  {discount}% OFF
                </span>
              )}

              <HeartBurstButton
                active={fav}
                onToggle={() => toggleFavourite(product.id, product.name)}
                ariaLabel={fav ? 'Remove from favourites' : 'Save to favourites'}
                size="md"
                className="absolute right-4 top-4 z-20"
              />

              <span className="pointer-events-none absolute bottom-3 left-4 rounded-md bg-[#013230]/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]">
                {currentView.label}
              </span>
            </div>

            {/* 4 Clickable Thumbnail Views */}
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {VIEW_MODES.map((view, idx) => {
                const active = idx === selectedViewIdx;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => setSelectedViewIdx(idx)}
                    aria-label={`Show ${view.label}`}
                    className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#FAF6EE] text-center transition-all ${
                      active
                        ? 'border-[#013230] ring-2 ring-[#013230]'
                        : 'border-[#013230]/12 hover:border-[#013230]/40'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EBDD]">
                      <MarketImage
                        src={product.imageUrl}
                        alt={`${product.name} ${view.label}`}
                        title={view.label}
                        category={product.categoryName}
                        className={`h-full w-full ${view.imgClass}`}
                      />
                    </div>
                    <span
                      className={`truncate px-1 py-1.5 font-mono text-[10px] font-semibold ${
                        active ? 'text-[#013230]' : 'text-[#013230]/60'
                      }`}
                    >
                      {view.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Product Info & Actions */}
          <div className="flex flex-col lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to={`/category/${encodeURIComponent(category?.slug || 'all')}`}
                className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF6A1F] hover:underline"
              >
                {product.categoryName}
              </Link>

              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                  stock < 1
                    ? 'bg-[#EAE0CE] text-[#013230]/60'
                    : stock <= 6
                      ? 'bg-[#FF6A1F]/15 text-[#FF6A1F]'
                      : 'bg-[#013230] text-[#F3EBDD]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    stock < 1 ? 'bg-[#013230]/40' : stock <= 6 ? 'bg-[#FF6A1F]' : 'bg-[#22C55E]'
                  }`}
                />
                {stock < 1 ? 'Out of Stock' : stock <= 6 ? `Low Stock (${stock} left)` : 'In Stock'}
              </span>
            </div>

            <h1 className="mt-2.5 font-display text-3xl font-bold leading-tight text-[#013230] sm:text-4xl">
              {product.name}
            </h1>

            {/* Rating Summary Link */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('reviews');
                document
                  .getElementById('product-tabs')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="mt-2 inline-flex w-fit items-center gap-2 text-xs text-[#013230]/75 hover:text-[#013230]"
            >
              <span className="flex items-center gap-0.5 text-[#FF6A1F]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`h-3.5 w-3.5 ${
                      n <= Math.round(ratingStats.average) ? 'fill-[#FF6A1F]' : 'opacity-30'
                    }`}
                  />
                ))}
              </span>
              <span className="font-mono font-semibold text-[#013230]">
                {ratingStats.average.toFixed(1)}
              </span>
              <span className="underline underline-offset-2">
                {productReviews.length} {productReviews.length === 1 ? 'review' : 'reviews'}
              </span>
            </button>

            {/* Price Block */}
            <div className="mt-5 flex flex-wrap items-baseline gap-3 border-y border-[#013230]/12 py-4">
              <span className="font-mono text-3xl font-bold text-[#013230] tabular-nums">
                {formatINR(price)}
              </span>
              {origPrice > price && (
                <span className="font-mono text-base text-[#013230]/45 line-through tabular-nums">
                  {formatINR(origPrice)}
                </span>
              )}
              {discount > 0 && (
                <span className="rounded-md bg-[#FF6A1F]/14 px-2 py-0.5 font-mono text-xs font-bold text-[#FF6A1F]">
                  Save {formatINR(origPrice - price)} ({discount}% OFF)
                </span>
              )}
              <span className="ml-auto font-mono text-[11px] text-[#013230]/55">
                Inclusive of all taxes
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#013230]/78">{product.description}</p>

            {/* Weight / Size Pill Selector */}
            <div className="mt-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#013230]/65">
                Choose Pack Size
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {variants.map((v, idx) => {
                  const selected = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(idx);
                        setQty(1);
                      }}
                      className={`flex min-w-[96px] flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-colors ${
                        selected
                          ? 'border-[#013230] bg-[#013230] text-[#F3EBDD]'
                          : 'border-[#013230]/18 bg-[#FAF6EE] text-[#013230] hover:border-[#013230]'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold">{v.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          selected ? 'text-[#FF6A1F]' : 'text-[#013230]/65'
                        }`}
                      >
                        {formatINR(v.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Row: Qty Stepper + Add to Cart (Deep Teal) + Buy Now (Orange) */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div
                className="grid h-12 w-full shrink-0 grid-cols-3 items-center overflow-hidden rounded-xl border border-[#013230]/20 bg-[#FAF6EE] text-[#013230] sm:w-32"
                aria-label="Select quantity"
              >
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  aria-label="Decrease quantity"
                  className="flex h-full items-center justify-center transition-colors hover:bg-[#EAE0CE] disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-center font-mono text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                  disabled={stock < 1 || qty >= stock}
                  aria-label="Increase quantity"
                  className="flex h-full items-center justify-center transition-colors hover:bg-[#EAE0CE] disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={stock < 1}
                onClick={(e) => addToCart(product, activeVariant.label, qty, e.currentTarget)}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#013230] px-5 text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#05423F] active:scale-[0.98] disabled:opacity-45"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>
                  {qty > 1 ? `Add to cart · ${formatINR(price * qty)}` : 'Add to cart'}
                </span>
              </button>

              <button
                type="button"
                disabled={stock < 1}
                onClick={handleBuyNow}
                className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#FF6A1F] px-5 text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711] active:scale-[0.98] disabled:opacity-45"
              >
                Buy now
              </button>
            </div>

            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#013230]/62">
              <Truck className="h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
              <span>
                Free delivery on orders{' '}
                <strong className="font-mono font-semibold text-[#013230]">
                  ₹{catalog?.delivery.freeThreshold ?? 599}+
                </strong>{' '}
                · Delivered fresh same day
              </span>
            </p>

            {/* Compact Assurance Row */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-2xl border border-[#013230]/10 bg-[#FAF6EE] p-4 sm:grid-cols-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F]/12 text-[#FF6A1F]">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight text-[#013230]">
                    Same-day delivery
                  </p>
                  <p className="text-[10.5px] text-[#013230]/58">Insulated crates</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F]/12 text-[#FF6A1F]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight text-[#013230]">
                    Farm-direct check
                  </p>
                  <p className="text-[10.5px] text-[#013230]/58">Sorted every morning</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6A1F]/12 text-[#FF6A1F]">
                  <Truck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight text-[#013230]">
                    Easy replacement
                  </p>
                  <p className="text-[10.5px] text-[#013230]/58">No-hassle freshness guarantee</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Tabs: Rating & Reviews | Description */}
        <section
          id="product-tabs"
          className="scroll-mt-20 rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] p-5 sm:p-8"
        >
          <div className="flex gap-6 border-b border-[#013230]/12">
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`border-b-2 pb-3 text-sm font-semibold transition-colors ${
                activeTab === 'reviews'
                  ? 'border-[#FF6A1F] text-[#013230]'
                  : 'border-transparent text-[#013230]/55 hover:text-[#013230]'
              }`}
            >
              Rating &amp; Reviews ({productReviews.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('description')}
              className={`border-b-2 pb-3 text-sm font-semibold transition-colors ${
                activeTab === 'description'
                  ? 'border-[#FF6A1F] text-[#013230]'
                  : 'border-transparent text-[#013230]/55 hover:text-[#013230]'
              }`}
            >
              Description
            </button>
          </div>

          {activeTab === 'reviews' ? (
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Average Rating & 5-Star Breakdown Bars */}
              <div className="space-y-5 lg:col-span-4">
                <div>
                  <p className="font-mono text-4xl font-bold text-[#013230] tabular-nums">
                    {ratingStats.average.toFixed(1)}
                    <span className="ml-1.5 font-sans text-sm font-medium text-[#013230]/60">
                      out of 5
                    </span>
                  </p>
                  <div className="mt-1.5 flex items-center gap-1 text-[#FF6A1F]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= Math.round(ratingStats.average) ? 'fill-[#FF6A1F]' : 'opacity-30'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-[#013230]/62">
                    Based on {productReviews.length} customer{' '}
                    {productReviews.length === 1 ? 'rating' : 'ratings'}
                  </p>
                </div>

                <div className="space-y-2">
                  {[5, 4, 3, 2, 1].map((starNum, idx) => {
                    const count = ratingStats.counts[idx];
                    const pct =
                      productReviews.length > 0 ? (count / productReviews.length) * 100 : 0;
                    return (
                      <div key={starNum} className="flex items-center gap-2.5 text-xs">
                        <span className="w-8 font-mono font-semibold text-[#013230]">
                          {starNum} ★
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EAE0CE]">
                          <div
                            className="h-full rounded-full bg-[#FF6A1F] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-6 text-right font-mono text-[#013230]/60 tabular-nums">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setReviewFormOpen((o) => !o)}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#013230] bg-transparent px-4 text-xs font-semibold text-[#013230] transition-colors hover:bg-[#013230] hover:text-[#F3EBDD]"
                >
                  {reviewFormOpen ? 'Cancel review' : 'Review this product'}
                </button>
              </div>

              {/* Reviews List + Interactive Form */}
              <div className="space-y-4 lg:col-span-8">
                {reviewFormOpen && (
                  <form
                    onSubmit={handleSubmitReview}
                    className="space-y-3 rounded-2xl border border-[#013230]/15 bg-[#F3EBDD] p-4 sm:p-5"
                  >
                    <p className="font-display text-lg font-bold text-[#013230]">
                      Share your feedback
                    </p>

                    <div className="flex items-center gap-1.5">
                      <span className="mr-2 text-xs font-semibold text-[#013230]/70">
                        Your rating:
                      </span>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setReviewRating(n)}
                          aria-label={`Rate ${n} out of 5`}
                          className="p-0.5 text-[#FF6A1F] transition-transform hover:scale-110"
                        >
                          <Star
                            className={`h-5 w-5 ${n <= reviewRating ? 'fill-[#FF6A1F]' : 'opacity-35'}`}
                          />
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Your name"
                      className="h-10 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230] placeholder:text-[#013230]/45 focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                    />

                    <textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      rows={3}
                      placeholder="How was the freshness, packaging, and taste?"
                      className="w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] p-3 text-xs text-[#013230] placeholder:text-[#013230]/45 focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                    />

                    {reviewError && (
                      <p className="text-xs font-semibold text-[#FF6A1F]">{reviewError}</p>
                    )}

                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center rounded-xl bg-[#FF6A1F] px-5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711]"
                    >
                      Post review
                    </button>
                  </form>
                )}

                <div className="divide-y divide-[#013230]/10">
                  {productReviews.map((rev) => (
                    <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#013230]">{rev.author}</span>
                          <span className="flex items-center gap-0.5 text-[#FF6A1F]">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`h-3 w-3 ${n <= rev.rating ? 'fill-[#FF6A1F]' : 'opacity-30'}`}
                              />
                            ))}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#013230]/50">
                          {rev.createdAt}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#013230]/78">
                        {rev.comment}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <h2 className="font-display text-xl font-bold text-[#013230]">
                  About {product.name}
                </h2>
                <p className="text-sm leading-relaxed text-[#013230]/80">{product.description}</p>
                {product.benefits.length > 0 && (
                  <div>
                    <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#013230]/60">
                      Key Benefits &amp; Usage
                    </h3>
                    <ul className="mt-2.5 space-y-2">
                      {product.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-sm text-[#013230]/82">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A1F]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#013230]/10 bg-[#F3EBDD] p-5 md:col-span-5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#013230]/60">
                  Product Details
                </h3>
                <dl className="mt-3 space-y-2.5 text-xs">
                  <div className="flex justify-between border-b border-[#013230]/10 pb-2">
                    <dt className="text-[#013230]/62">SKU</dt>
                    <dd className="font-mono font-semibold text-[#013230]">{product.sku}</dd>
                  </div>
                  <div className="flex justify-between border-b border-[#013230]/10 pb-2">
                    <dt className="text-[#013230]/62">Aisle</dt>
                    <dd className="font-semibold text-[#013230]">
                      {category ? `Aisle ${String(category.aisleNumber).padStart(2, '0')} · ` : ''}
                      {product.categoryName}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-[#013230]/10 pb-2">
                    <dt className="text-[#013230]/62">Selected Pack</dt>
                    <dd className="font-mono font-semibold text-[#013230]">
                      {activeVariant.label}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#013230]/62">Availability</dt>
                    <dd className="font-mono font-semibold text-[#013230]">
                      {stock > 0 ? `${stock} units ready` : 'Out of stock'}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => navigate(`/category/${encodeURIComponent(category?.slug || 'all')}`)}
                  className="mt-5 h-9 w-full rounded-xl bg-[#013230] text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
                >
                  Explore more in {product.categoryName}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section aria-label="You may also like" className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#013230] sm:text-2xl">
                You may also like
              </h2>
              <Link
                to={`/category/${encodeURIComponent(category?.slug || 'all')}`}
                className="text-xs font-semibold text-[#FF6A1F] hover:underline"
              >
                View aisle
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} onInspect={onInspectProduct} />
              ))}
            </div>
          </section>
        )}
      </div>
    </ShopShell>
  );
}
