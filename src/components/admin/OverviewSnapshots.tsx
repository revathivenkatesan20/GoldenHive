import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  MessageSquare,
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { formatINR, type AdminOverviewResponse } from '../../api';
import type { OrderStatus, Product } from '../../types';
import { MarketImage } from '../MarketImage';

interface OverviewSnapshotsProps {
  overview: AdminOverviewResponse;
  onNavigateTab: (
    tab: 'orders' | 'products' | 'whatsapp' | 'customers' | 'categories',
  ) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onQuickRestock: (product: Product) => void;
  restockingId: string | null;
}

const QUICK_STATUSES: OrderStatus[] = [
  'Placed',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'bg-[#013230] text-[#F3EBDD]';
    case 'Packed':
    case 'Out for Delivery':
      return 'bg-[#FF6A1F]/16 text-[#E25711]';
    case 'Cancelled':
      return 'bg-[#EAE0CE] text-[#013230]/55 line-through';
    case 'Placed':
    default:
      return 'bg-[#FF6A1F] text-[#F3EBDD]';
  }
}

export function OverviewSnapshots({
  overview,
  onNavigateTab,
  onUpdateOrderStatus,
  onQuickRestock,
  restockingId,
}: OverviewSnapshotsProps) {
  const recentOrders = useMemo(() => overview.orders.slice(0, 5), [overview.orders]);

  const lowStockProducts = useMemo(
    () =>
      [...overview.products]
        .filter((p) => p.stock <= 20)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 5),
    [overview.products],
  );

  const topSellingProducts = useMemo(() => {
    const agg = new Map<
      string,
      { id: string; name: string; imageUrl: string; units: number; revenue: number }
    >();
    const byId = new Map(overview.products.map((p) => [p.id, p]));

    for (const order of overview.orders) {
      if (order.orderStatus === 'Cancelled') continue;
      for (const item of order.items) {
        const prod = byId.get(item.productId);
        const cur = agg.get(item.productId) || {
          id: item.productId,
          name: item.productName,
          imageUrl: prod?.imageUrl || '',
          units: 0,
          revenue: 0,
        };
        cur.units += item.quantity;
        cur.revenue += item.lineTotal;
        agg.set(item.productId, cur);
      }
    }

    const sorted = [...agg.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue);
    if (sorted.length > 0) return sorted.slice(0, 4);

    // Graceful fallback when no orders exist yet
    return overview.products.slice(0, 4).map((p) => ({
      id: p.id,
      name: p.name,
      imageUrl: p.imageUrl,
      units: 0,
      revenue: 0,
    }));
  }, [overview.orders, overview.products]);

  const maxUnits = Math.max(1, ...topSellingProducts.map((p) => p.units));

  const recentLogs = useMemo(
    () => overview.whatsappLogs.slice(0, 3),
    [overview.whatsappLogs],
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* 1. Recent Orders (Top 4-5 rows) */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-[#013230]/10 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#013230] text-[#F3EBDD]">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold leading-none text-[#013230]">
                  Recent Orders
                </h3>
                <p className="mt-1 text-[11px] text-[#013230]/60">
                  Latest checkouts with quick status toggle
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#FF6A1F] hover:text-[#E25711]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#013230]/60">
              No orders placed yet. New checkouts will appear here automatically.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#013230]/8">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#013230]">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getStatusBadgeClass(
                          order.orderStatus,
                        )}`}
                      >
                        {order.orderStatus === 'Placed' ? 'Pending' : order.orderStatus}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#013230]/68">
                      {order.customerName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#013230] tabular-nums">
                      {formatINR(order.totalAmount)}
                    </span>
                    <select
                      aria-label={`Quick status for ${order.orderNumber}`}
                      value={order.orderStatus}
                      onChange={(e) =>
                        onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                      }
                      className="h-8 rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-2 text-[11px] font-semibold text-[#013230] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                    >
                      {QUICK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. Low Stock Alerts */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-[#013230]/10 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF6A1F] text-[#F3EBDD]">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold leading-none text-[#013230]">
                  Low Stock Alerts
                </h3>
                <p className="mt-1 text-[11px] text-[#013230]/60">
                  Items at 20 units or fewer
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#FF6A1F] hover:text-[#E25711]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <Package className="h-6 w-6 text-[#013230]/40" />
              <p className="text-xs font-medium text-[#013230]/65">
                Every SKU is well stocked right now.
              </p>
            </div>
          ) : (
            <div className="mt-2 divide-y divide-[#013230]/8">
              {lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <MarketImage
                      src={p.imageUrl}
                      alt={p.name}
                      title={p.name}
                      className="h-10 w-10 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#013230]">{p.name}</p>
                      <p className="font-mono text-[10px] text-[#013230]/58">
                        {p.categoryName} · {p.sku}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-md bg-[#FF6A1F]/14 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E25711] tabular-nums">
                      {p.stock} left
                    </span>
                    <button
                      type="button"
                      disabled={restockingId === p.id}
                      onClick={() => onQuickRestock(p)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#013230] px-2.5 text-[11px] font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] disabled:opacity-50"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{restockingId === p.id ? '...' : 'Restock'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Top Selling Products */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-[#013230]/10 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#013230] text-[#FF6A1F]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold leading-none text-[#013230]">
                  Top Selling Products
                </h3>
                <p className="mt-1 text-[11px] text-[#013230]/60">
                  Best performers by units sold and revenue
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#FF6A1F] hover:text-[#E25711]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 space-y-3.5">
            {topSellingProducts.map((item, idx) => {
              const widthPct = item.units > 0 ? Math.max(8, (item.units / maxUnits) * 100) : 6;
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 font-mono text-[11px] font-bold text-[#013230]/45">
                        0{idx + 1}
                      </span>
                      <MarketImage
                        src={item.imageUrl}
                        alt={item.name}
                        title={item.name}
                        className="h-8 w-8 shrink-0 rounded-md"
                      />
                      <span className="truncate font-semibold text-[#013230]">{item.name}</span>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                      <span className="font-bold text-[#013230]">{formatINR(item.revenue)}</span>
                      <span className="ml-1.5 text-[#013230]/58">{item.units} sold</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0CE]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0 ? 'bg-[#FF6A1F]' : 'bg-[#013230]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Recent WhatsApp Alerts Log (Last 3 messages) */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-[#013230]/10 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#05423F] text-[#F3EBDD]">
                <MessageSquare className="h-4 w-4 text-[#FF6A1F]" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold leading-none text-[#013230]">
                  Recent WhatsApp Alerts
                </h3>
                <p className="mt-1 text-[11px] text-[#013230]/60">
                  Last 3 automated owner &amp; customer updates
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('whatsapp')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#FF6A1F] hover:text-[#E25711]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#013230]/60">
              No WhatsApp notifications logged yet.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#013230]/8">
              {recentLogs.map((log) => {
                const isLive = log.deliveryMode === 'whatsapp_api';
                return (
                  <div key={log.id} className="py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#013230]">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isLive ? 'bg-[#013230]' : 'bg-[#FF6A1F]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {log.orderNumber} →{' '}
                          {log.recipientRole === 'owner' ? 'Owner' : 'Customer'}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-[#013230]/55">
                        {isLive ? 'Delivered' : 'Logged'} ·{' '}
                        {new Date(log.sentAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 pl-4 text-[11px] leading-relaxed text-[#013230]/72">
                      {log.messageBody}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
