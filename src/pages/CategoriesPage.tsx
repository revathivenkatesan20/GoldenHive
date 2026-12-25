import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { CatalogResponse } from '../api';
import type { Product, PublicUser } from '../types';
import { MarketImage } from '../components/MarketImage';
import { ShopShell } from '../components/ShopShell';

interface CategoriesPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

export function CategoriesPage({
  catalog,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: CategoriesPageProps) {
  const navigate = useNavigate();
  const categories = catalog?.categories || [];
  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/catalog');
  };
  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const countByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of activeProducts) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [activeProducts]);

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
              onClick={handleGoBack}
              aria-label="Go back"
              className="mb-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-3xl">
              All Categories
            </h1>
            <p className="mt-1 text-xs text-[#013230]/65 sm:text-sm">
              Browse all {categories.length || 10} fresh aisles · {activeProducts.length} active
              products
            </p>
          </div>
          <Link
            to="/category/all"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#013230] px-4 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#012422]"
          >
            <span>Browse All Products</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#FF6A1F]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {categories.map((cat) => {
            const count = countByCat.get(cat.id) || 0;
            return (
              <Link
                key={cat.id}
                to={`/category/${encodeURIComponent(cat.slug)}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#013230]/10 bg-[#FAF6EE] shadow-[0_1px_3px_rgba(1,50,48,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#013230]/25 hover:shadow-[0_10px_24px_rgba(1,50,48,0.08)]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FAF6EE]">
                  <MarketImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    title={cat.name}
                    category={cat.name}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <span className="font-mono text-[10px] font-medium text-[#013230]/50">
                    Aisle {String(cat.aisleNumber).padStart(2, '0')} · {count}{' '}
                    {count === 1 ? 'item' : 'items'}
                  </span>
                  <h2 className="mt-1 font-display text-base font-bold leading-snug text-[#013230] group-hover:text-[#FF6A1F]">
                    {cat.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#013230]/62">
                    {cat.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </ShopShell>
  );
}
