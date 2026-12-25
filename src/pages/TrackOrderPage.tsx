import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, formatINR, type CatalogResponse } from '../api';
import { ShopShell } from '../components/ShopShell';
import type { Order, Product, PublicUser } from '../types';

interface TrackOrderPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

const STAGES = [
  { key: 'Placed', label: 'Order Placed', desc: 'Received by store' },
  { key: 'Packed', label: 'Packed Fresh', desc: 'Sorted & sealed' },
  { key: 'Out for Delivery', label: 'Out for Delivery', desc: 'On the way to you' },
  { key: 'Delivered', label: 'Delivered', desc: 'At your doorstep' },
];

export function TrackOrderPage({
  catalog,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: TrackOrderPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orderCode, setOrderCode] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Partial<Order> | null>(null);

  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const lookupOrder = useCallback(async (code: string, phoneNum?: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setError('Enter your order number (for example: GH-2026-1041).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.trackOrder(clean, phoneNum?.trim() || undefined);
      setTrackedOrder(res.order);
    } catch (err) {
      setTrackedOrder(null);
      setError(err instanceof Error ? err.message : 'Order not found. Check the order number.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = searchParams.get('order');
    if (initial) {
      setOrderCode(initial);
      lookupOrder(initial);
    }
  }, [searchParams, lookupOrder]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = orderCode.trim().toUpperCase();
    if (clean) {
      setSearchParams({ order: clean });
    }
    lookupOrder(clean, phone);
  };

  const activeIdx = trackedOrder?.orderStatus
    ? STAGES.findIndex((s) => s.key === trackedOrder.orderStatus)
    : -1;
  const isCancelled = trackedOrder?.orderStatus === 'Cancelled';

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-6">
        <div>
          <button
            type="button"
            onClick={() => {
              const idx = (window.history.state as { idx?: number } | null)?.idx;
              if (typeof idx === 'number' && idx > 0) navigate(-1);
              else navigate(customerUser ? '/profile' : '/catalog');
            }}
            aria-label="Go back"
            className="mb-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-3xl">
            Track Your Order
          </h1>
          <p className="mt-0.5 text-xs text-[#013230]/65 sm:text-sm">
            Enter your GoldenHive order number to view live packing &amp; delivery status.
          </p>
        </div>

        {/* Search Card */}
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] p-5 sm:p-6 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-[#013230]">Order Number</label>
            <input
              required
              type="text"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="e.g. GH-2026-1041"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#013230]/15 bg-[#F3EBDD] px-3.5 font-mono text-sm text-[#013230] uppercase focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#013230]">
              Phone Number <span className="font-normal text-[#013230]/50">(optional)</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#013230]/15 bg-[#F3EBDD] px-3.5 text-sm text-[#013230] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#013230] px-5 text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] disabled:opacity-55"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>{loading ? 'Checking...' : 'Track Order'}</span>
            </button>
          </div>
        </form>

        {error && (
          <p className="rounded-2xl border border-[#FF6A1F]/40 bg-[#FAF6EE] px-5 py-4 text-sm font-semibold text-[#E25711]">
            {error}
          </p>
        )}

        {trackedOrder && (
          <section className="space-y-6 rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#013230]/10 pb-5">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FF6A1F]">
                  Order Status
                </p>
                <h2 className="mt-1 font-mono text-2xl font-bold text-[#013230]">
                  {trackedOrder.orderNumber}
                </h2>
                <p className="mt-1 text-xs text-[#013230]/65">
                  Payment: <strong>{trackedOrder.paymentMethod}</strong> (
                  {trackedOrder.paymentStatus === 'paid' ? 'Paid' : 'COD'})
                  {trackedOrder.updatedAt
                    ? ` · Updated ${new Date(trackedOrder.updatedAt).toLocaleString()}`
                    : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-2xl font-bold text-[#013230] tabular-nums">
                  {formatINR(trackedOrder.totalAmount || 0)}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#013230] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F3EBDD]">
                  {trackedOrder.orderStatus}
                </span>
              </div>
            </div>

            {isCancelled ? (
              <div className="flex items-center gap-3 rounded-2xl bg-[#DC2626]/10 p-4 text-sm font-semibold text-[#B91C1C]">
                <XCircle className="h-5 w-5 shrink-0" />
                <span>This order has been cancelled.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                {STAGES.map((stage, idx) => {
                  const done = idx <= activeIdx;
                  const current = idx === activeIdx;
                  return (
                    <div
                      key={stage.key}
                      className={`rounded-2xl border p-4 transition-colors ${
                        current
                          ? 'border-[#FF6A1F] bg-[#FF6A1F]/10'
                          : done
                            ? 'border-[#013230]/20 bg-[#013230] text-[#F3EBDD]'
                            : 'border-[#013230]/10 bg-[#F3EBDD]/60 text-[#013230]/55'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {done ? (
                          <CheckCircle2
                            className={`h-5 w-5 ${current ? 'text-[#FF6A1F]' : 'text-[#FF8A4C]'}`}
                          />
                        ) : idx === 2 ? (
                          <Truck className="h-5 w-5" />
                        ) : (
                          <Package className="h-5 w-5" />
                        )}
                        <span className="font-mono text-[10px] font-bold opacity-70">
                          0{idx + 1}
                        </span>
                      </div>
                      <p
                        className={`mt-3 font-display text-base font-bold ${
                          current ? 'text-[#013230]' : ''
                        }`}
                      >
                        {stage.label}
                      </p>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          done && !current ? 'text-[#F3EBDD]/75' : 'opacity-75'
                        }`}
                      >
                        {stage.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {trackedOrder.items && trackedOrder.items.length > 0 && (
              <div className="rounded-2xl bg-[#F3EBDD] p-4">
                <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#013230]/60">
                  Items in this order
                </p>
                <ul className="divide-y divide-[#013230]/8 text-xs">
                  {trackedOrder.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between py-1.5">
                      <span className="text-[#013230]">
                        {item.productName}{' '}
                        <span className="font-mono text-[#013230]/55">
                          ({item.variantLabel}) × {item.quantity}
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {item.isFreebie ? 'FREE' : formatINR(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </ShopShell>
  );
}
