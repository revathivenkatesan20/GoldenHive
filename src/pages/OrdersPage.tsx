import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ClipboardList, Loader2, Truck } from 'lucide-react';
import { api, formatINR, type CatalogResponse } from '../api';
import { ShopShell } from '../components/ShopShell';
import type { Order, Product, PublicUser } from '../types';

interface OrdersPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  customerToken: string | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

const STATUS_STYLE: Record<string, string> = {
  Placed: 'bg-[#013230]/10 text-[#013230]',
  Packed: 'bg-[#F59E0B]/18 text-[#92400E]',
  'Out for Delivery': 'bg-[#FF6A1F]/16 text-[#E25711]',
  Delivered: 'bg-[#16A34A]/15 text-[#15803D]',
  Cancelled: 'bg-[#DC2626]/12 text-[#B91C1C]',
};

export function OrdersPage({
  catalog,
  customerUser,
  customerToken,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: OrdersPageProps) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  useEffect(() => {
    if (!customerToken || !customerUser) {
      setOrders([]);
      return;
    }
    setLoading(true);
    setError('');
    api
      .getMyOrders(customerToken)
      .then((res) => setOrders(res.orders))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load orders.'))
      .finally(() => setLoading(false));
  }, [customerToken, customerUser]);

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Back to Profile"
              className="mb-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Profile</span>
            </button>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-3xl">
              My Orders
            </h1>
            <p className="mt-0.5 text-xs text-[#013230]/65 sm:text-sm">
              Every order placed with your GoldenHive account
            </p>
          </div>

          <Link
            to="/track"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF6A1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E25711]"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Track an Order</span>
          </Link>
        </div>

        {!customerUser ? (
          <div className="rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] px-6 py-14 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-[#FF6A1F]" />
            <h2 className="mt-3 font-display text-2xl font-bold text-[#013230]">
              Sign in to view your orders
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs text-[#013230]/68">
              You can also track a guest order anytime using your order number and phone.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onOpenAccount('orders')}
                className="h-10 rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
              >
                Sign in / Register
              </button>
              <Link
                to="/track"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#013230]/20 bg-[#F3EBDD] px-5 text-xs font-semibold text-[#013230]"
              >
                Track Guest Order
              </Link>
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] py-16 text-sm text-[#013230]/70">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF6A1F]" />
            Loading your orders...
          </div>
        ) : error ? (
          <p className="rounded-2xl border border-[#FF6A1F]/40 bg-[#FAF6EE] px-5 py-6 text-center text-sm font-semibold text-[#E25711]">
            {error}
          </p>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] px-6 py-14 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-[#FF6A1F]" />
            <h2 className="mt-3 font-display text-2xl font-bold text-[#013230]">No orders yet</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs text-[#013230]/68">
              Fill your basket with fresh produce, dairy, and everyday spices.
            </p>
            <Link
              to="/catalog"
              className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
            >
              <span>Start Shopping</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <article
                key={order.id}
                className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#013230]/10 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-[#013230]">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${
                          STATUS_STYLE[order.orderStatus] || STATUS_STYLE.Placed
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#013230]/62">
                      Placed on {new Date(order.createdAt).toLocaleString()} · {order.paymentMethod}{' '}
                      ({order.paymentStatus === 'paid' ? 'Paid' : 'COD'})
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-lg font-bold text-[#013230] tabular-nums">
                      {formatINR(order.totalAmount)}
                    </p>
                    <p className="text-[11px] text-[#013230]/58">
                      {order.items.reduce((sum, i) => sum + i.quantity, 0)} items
                    </p>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-[#013230]/8 text-xs">
                  {order.items.map((item, idx) => (
                    <li
                      key={`${order.id}-${idx}`}
                      className="flex items-center justify-between gap-3 py-1.5"
                    >
                      <span className="text-[#013230]/85">
                        {item.productName}{' '}
                        <span className="font-mono text-[#013230]/55">
                          ({item.variantLabel}) × {item.quantity}
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-[#013230] tabular-nums">
                        {item.isFreebie ? 'FREE' : formatINR(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#013230]/10 pt-3">
                  <p className="truncate text-[11px] text-[#013230]/62">
                    Deliver to: <strong className="text-[#013230]">{order.shippingAddress}</strong>
                  </p>
                  <Link
                    to={`/track?order=${encodeURIComponent(order.orderNumber)}`}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#013230] px-3 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Track Order</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </ShopShell>
  );
}
