import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Tag } from 'lucide-react';
import type { CatalogResponse } from '../api';
import { useCart } from '../context/CartContext';
import type { Product, PublicUser } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ShopShell } from '../components/ShopShell';

interface OffersPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  copiedCode: string;
  onCopyCoupon: (code: string) => void;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

export function OffersPage({
  catalog,
  customerUser,
  copiedCode,
  onCopyCoupon,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: OffersPageProps) {
  const navigate = useNavigate();
  const { applyCouponAndOpen } = useCart();
  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/catalog');
  };

  const allActiveProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );
  const coupons = useMemo(
    () => (catalog?.coupons || []).filter((c) => c.isActive),
    [catalog?.coupons],
  );
  const dealProducts = useMemo(
    () => [...allActiveProducts].sort((a, b) => b.discountPercent - a.discountPercent),
    [allActiveProducts],
  );

  return (
    <ShopShell
      products={allActiveProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-7">
        <div>
          <button
            type="button"
            onClick={handleGoBack}
            aria-label="Go back"
            className="mb-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-[28px]">
            Offers &amp; Coupons
          </h1>
          <p className="mt-0.5 text-xs text-[#013230]/68">
            Tap Apply on any coupon to attach it directly to your basket.
          </p>
        </div>

        {/* Active Coupons Grid — balanced 2 featured + 3 compact on lg+ (zero empty slots for 5 coupons) */}
        <section
          aria-label="Active coupons"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-6"
        >
          {coupons.map((coupon, idx) => (
            <div
              key={coupon.code}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-transform duration-150 hover:-translate-y-0.5 ${
                coupons.length === 5 && idx < 2
                  ? 'lg:col-span-3'
                  : 'lg:col-span-2'
              } ${
                idx === 0
                  ? 'border-[#013230] bg-[#013230] text-[#F3EBDD]'
                  : idx === 1
                    ? 'border-[#FF6A1F] bg-[#FF6A1F] text-white'
                    : 'border-[#013230]/12 bg-[#FAF6EE] text-[#013230]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider opacity-80">
                    <Tag className="h-3 w-3" />
                    Min ₹{coupon.minOrderAmount}
                  </span>
                  <span className="rounded-md bg-black/10 px-2 py-0.5 font-mono text-xs font-bold">
                    {coupon.code}
                  </span>
                </div>
                <h2 className="mt-3 font-display text-xl font-bold">
                  {coupon.discountType === 'percent'
                    ? `${coupon.discountValue}% Off Your Basket`
                    : `Flat ₹${coupon.discountValue} Off`}
                </h2>
                <p className="mt-1 text-xs leading-relaxed opacity-80">{coupon.description}</p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyCouponAndOpen(coupon.code)}
                  className={`h-9 flex-1 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 ${
                    idx === 1 ? 'bg-[#013230] text-[#F3EBDD]' : 'bg-[#FF6A1F] text-white'
                  }`}
                >
                  Apply to Basket
                </button>
                <button
                  type="button"
                  onClick={() => onCopyCoupon(coupon.code)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-black/10 px-3 text-xs font-semibold transition-opacity hover:opacity-80"
                >
                  {copiedCode === coupon.code ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Top Discounted Products */}
        <section aria-label="Discounted products" className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#013230]">Top Savings Right Now</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
            {dealProducts.map((product) => (
              <ProductCard key={product.id} product={product} onInspect={onInspectProduct} />
            ))}
          </div>
        </section>
      </div>
    </ShopShell>
  );
}
