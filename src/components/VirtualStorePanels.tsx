import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  MessageCircle,
  Package,
  ShieldCheck,
  ShoppingBasket,
  Smartphone,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { formatINR } from '../api';
import type { Category, Product } from '../types';
import { MarketImage } from './MarketImage';
import type { FeatureId } from './supermarket/characters';

interface CategoryPreviewPanelProps {
  category: Category;
  products: Product[];
  loading: boolean;
  error: string;
  onClose: () => void;
  onViewAll: (category: Category) => void;
}

export function CategoryPreviewPanel({
  category,
  products,
  loading,
  error,
  onClose,
  onViewAll,
}: CategoryPreviewPanelProps) {
  return (
    <>
      {/* Subtle semi-transparent backdrop scrim separating the crisp drawer from the 3D scene without blocking orbit/clicks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 bg-gradient-to-l from-[#011C1A]/82 via-[#011C1A]/30 to-transparent"
      />
      <aside
        aria-label={`${category.name} preview`}
        className="fixed bottom-4 right-4 z-30 flex max-h-[calc(100svh-6rem)] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#F3EBDD]/25 bg-[#013230] text-[#F3EBDD] shadow-[0_24px_60px_rgba(1,16,15,0.68)] sm:top-20 sm:bottom-auto sm:right-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F3EBDD]/12 bg-[#012927] px-5 py-4">
          <div>
            <p className="font-mono text-[11px] font-medium text-[#FF6A1F]">
              Aisle {String(category.aisleNumber).padStart(2, '0')} · Live Shelf Preview
            </p>
            <h3 className="mt-1 font-display text-xl font-bold leading-snug text-[#F3EBDD]">
              {category.name}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#F3EBDD]/72">{category.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category preview"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#F3EBDD]/20 text-[#F3EBDD]/80 transition-colors hover:border-[#FF6A1F] hover:bg-[#FF6A1F] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#F3EBDD]/75">
              <Loader2 className="h-4 w-4 animate-spin text-[#FF6A1F]" />
              <span>Loading products from store API...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-[#FF6A1F]/40 bg-[#012422] p-4 text-xs text-[#F3EBDD]/85">
              {error}
            </div>
          ) : products.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-display text-base font-bold">No stock listed right now</p>
              <p className="mt-1 text-xs text-[#F3EBDD]/68">
                Check back soon or browse other aisles inside the catalog.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {products.slice(0, 4).map((p) => {
                const inStock = p.stock > 0;
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-3.5 rounded-xl border border-[#F3EBDD]/12 bg-[#043C39] p-3 transition-colors hover:border-[#FF6A1F]/50"
                  >
                    <MarketImage
                      src={p.imageUrl}
                      alt={p.name}
                      title={p.name}
                      category={p.categoryName}
                      className="h-16 w-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-[#F3EBDD]">
                        {p.name}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#FF8A4C] tabular-nums">
                        {formatINR(p.price)}
                        {p.originalPrice > p.price && (
                          <span className="ml-2 text-[#F3EBDD]/45 line-through">
                            {formatINR(p.originalPrice)}
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-[11px] text-[#F3EBDD]/75">
                        {inStock ? `In stock · ${p.stock} available` : 'Out of stock'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-[#F3EBDD]/12 bg-[#012927] px-5 py-4">
          <button
            type="button"
            onClick={() => onViewAll(category)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#FF6A1F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#E25711]"
          >
            <span>View All Products</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

interface FeatureShowcasePanelProps {
  featureId: FeatureId;
  onClose: () => void;
  onStartShopping: () => void;
  onTrackOrder: () => void;
}

const ORDER_STEPS = [
  'Order placed',
  'Order confirmed',
  'Processing',
  'Packed',
  'Out for delivery',
  'Delivered',
];

export function FeatureShowcasePanel({
  featureId,
  onClose,
  onStartShopping,
  onTrackOrder,
}: FeatureShowcasePanelProps) {
  const [payStep, setPayStep] = useState(0);
  const [waStep, setWaStep] = useState(0);
  const [trackStep, setTrackStep] = useState(4);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) return;

    if (featureId === 'secure-payment') {
      const id = window.setInterval(() => {
        setPayStep((s) => (s + 1) % 3);
      }, 1700);
      return () => window.clearInterval(id);
    }

    if (featureId === 'whatsapp-automation') {
      const id = window.setInterval(() => {
        setWaStep((s) => (s + 1) % 3);
      }, 2200);
      return () => window.clearInterval(id);
    }

    if (featureId === 'order-tracking') {
      const id = window.setInterval(() => {
        setTrackStep((s) => (s + 1) % ORDER_STEPS.length);
      }, 1500);
      return () => window.clearInterval(id);
    }
  }, [featureId]);

  return (
    <aside
      aria-label="GoldenHive feature showcase"
      className="fixed bottom-4 right-4 z-30 flex max-h-[calc(100svh-6rem)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#F3EBDD]/20 bg-[#013230]/96 text-[#F3EBDD] shadow-2xl sm:top-20 sm:bottom-auto sm:right-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#F3EBDD]/12 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-[#FF6A1F]">
            {featureId === 'smart-shopping' && 'Interactive Aisle Experience'}
            {featureId === 'secure-payment' && 'Express Billing Preview'}
            {featureId === 'whatsapp-automation' && 'Automated Updates Preview'}
            {featureId === 'order-tracking' && 'Order Fulfillment Journey'}
          </p>
          <h3 className="mt-1 font-display text-xl font-bold leading-snug text-[#F3EBDD]">
            {featureId === 'smart-shopping' && 'Your Shopping, Made Simpler'}
            {featureId === 'secure-payment' && 'Secure & Flexible Payments'}
            {featureId === 'whatsapp-automation' && 'Stay Connected with WhatsApp'}
            {featureId === 'order-tracking' && 'Track Every Order'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close feature panel"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#F3EBDD]/18 text-[#F3EBDD]/80 transition-colors hover:border-[#FF6A1F] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 text-sm">
        {featureId === 'smart-shopping' && (
          <div className="space-y-4">
            <ul className="space-y-2.5 text-xs text-[#F3EBDD]/85">
              {[
                'Browse 10 product categories.',
                'Search for products.',
                'Select product variations.',
                'Manage shopping cart.',
                'Apply discount coupons.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onStartShopping}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#FF6A1F] px-4 text-xs font-semibold text-white hover:bg-[#E25711]"
            >
              <ShoppingBasket className="h-4 w-4" />
              Browse Catalog
            </button>
          </div>
        )}

        {featureId === 'secure-payment' && (
          <div className="space-y-4">
            {/* Animated showcase card (demo only) */}
            <div className="rounded-xl border border-[#F3EBDD]/15 bg-[#012422] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#F3EBDD]/70">DEMO CHECKOUT</span>
                <span className="font-mono font-semibold text-[#FF8A4C]">₹1,183.00</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#05423F] text-[#FF6A1F]">
                  {payStep === 0 && <Smartphone className="h-5 w-5" />}
                  {payStep === 1 && <ShieldCheck className="h-5 w-5" />}
                  {payStep === 2 && <CheckCircle2 className="h-5 w-5 text-[#4ADE80]" />}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F3EBDD]">
                    {payStep === 0 && 'Tap UPI or select payment method'}
                    {payStep === 1 && 'Verifying securely via Razorpay'}
                    {payStep === 2 && 'Payment confirmed · Order placed'}
                  </p>
                  <p className="text-[11px] text-[#F3EBDD]/60">
                    Showcase only — actual checkout runs on our dedicated cart flow.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                { label: 'Razorpay', icon: ShieldCheck },
                { label: 'UPI', icon: Smartphone },
                { label: 'Google Pay', icon: Wallet },
                { label: 'Debit & Credit Cards', icon: CreditCard },
                { label: 'Net Banking', icon: Building2 },
                { label: 'Cash on Delivery', icon: Package },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="flex items-center gap-2 rounded-lg border border-[#F3EBDD]/10 bg-[#05423F] px-2.5 py-2 text-[#F3EBDD]/90"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
                    <span className="truncate">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {featureId === 'whatsapp-automation' && (
          <div className="space-y-4">
            {/* Animated WhatsApp preview messages (demo only, sends zero messages) */}
            <div className="space-y-2 rounded-xl border border-[#1E7F4B]/50 bg-[#0B2A23] p-3.5">
              <div className="flex items-center gap-2 border-b border-[#F3EBDD]/10 pb-2 text-[11px] font-semibold text-[#7EE2A8]">
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp Preview · Demo</span>
              </div>
              {[
                'Order #GH-2048 confirmed! Preparing fresh groceries.',
                'Packed and inspected. Delivery partner assigned.',
                'Out for delivery — arriving at your doorstep shortly.',
              ].map((msg, i) => (
                <div
                  key={msg}
                  className={`rounded-lg px-3 py-2 text-[11px] leading-relaxed transition-opacity duration-300 ${
                    i <= waStep
                      ? 'bg-[#F3EBDD] text-[#013230] opacity-100'
                      : 'bg-[#05423F] text-[#F3EBDD]/40 opacity-50'
                  }`}
                >
                  {msg}
                </div>
              ))}
            </div>

            <ul className="space-y-2 text-xs text-[#F3EBDD]/85">
              {[
                'Automatic order confirmation.',
                'Order status notifications.',
                'Out-for-delivery updates.',
                'Delivery confirmation.',
                'Instant owner notifications for new orders.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {featureId === 'order-tracking' && (
          <div className="space-y-4">
            <ol className="space-y-2">
              {ORDER_STEPS.map((step, idx) => {
                const active = idx <= trackStep;
                const current = idx === trackStep;
                return (
                  <li
                    key={step}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs transition-colors ${
                      current
                        ? 'bg-[#FF6A1F]/18 font-semibold text-[#FF8A4C]'
                        : active
                          ? 'bg-[#05423F] text-[#F3EBDD]'
                          : 'bg-[#012422] text-[#F3EBDD]/45'
                    }`}
                  >
                    <span className="font-mono text-[11px] tabular-nums">
                      0{idx + 1}
                    </span>
                    <span className="flex-1">{step}</span>
                    {active && <Truck className={`h-3.5 w-3.5 ${current ? 'text-[#FF6A1F]' : 'text-[#F3EBDD]/60'}`} />}
                  </li>
                );
              })}
            </ol>

            <button
              type="button"
              onClick={onTrackOrder}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#FF6A1F] px-4 text-xs font-semibold text-white hover:bg-[#E25711]"
            >
              <span>Track Your Order</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
