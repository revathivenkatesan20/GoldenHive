import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, X } from 'lucide-react';
import type { CatalogResponse } from '../api';
import type { Product, PublicUser } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ShopShell } from '../components/ShopShell';

interface CategoryPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

type SortKey = 'relevance' | 'price-asc' | 'price-desc' | 'discount';

export function CategoryPage({
  catalog,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: CategoryPageProps) {
  const { slug = 'all' } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [inStockOnly, setInStockOnly] = useState(false);
  const [highDiscountOnly, setHighDiscountOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('relevance');

  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/catalog');
  };

  const query = (searchParams.get('q') || '').trim();
  const categories = catalog?.categories || [];
  const allActiveProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const activeCategory = useMemo(
    () => (slug === 'all' ? null : categories.find((c) => c.slug === slug) || null),
    [categories, slug],
  );

  const filteredProducts = useMemo(() => {
    const q = query.toLowerCase();
    const list = allActiveProducts.filter((p) => {
      if (activeCategory && p.categoryId !== activeCategory.id) return false;
      if (q) {
        const hay = `${p.name} ${p.categoryName} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (inStockOnly && p.stock < 1) return false;
      if (highDiscountOnly && p.discountPercent < 15) return false;
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'discount') {
      return [...list].sort((a, b) => b.discountPercent - a.discountPercent);
    }
    return list;
  }, [allActiveProducts, activeCategory, query, inStockOnly, highDiscountOnly, sortBy]);

  const pageTitle = query
    ? `Results for "${query}"`
    : activeCategory
      ? activeCategory.name
      : 'All Categories';

  return (
    <ShopShell
      products={allActiveProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-5">
        {/* Compact Breadcrumb + Header */}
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
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-[28px]">
              {pageTitle}
            </h1>
            {activeCategory && (
              <p className="mt-0.5 text-xs text-[#013230]/68">{activeCategory.description}</p>
            )}
          </div>

          <span className="font-mono text-xs font-medium text-[#013230]/65 tabular-nums">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {/* Category Quick-Switch Strip (no visible scrollbar) */}
        <div className="no-scrollbar -mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => navigate('/category/all')}
            className={`h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
              slug === 'all' && !query
                ? 'bg-[#013230] text-[#F3EBDD]'
                : 'bg-[#FAF6EE] text-[#013230]/80 hover:bg-[#EDE4D3]'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/category/${encodeURIComponent(cat.slug)}`)}
              className={`h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                slug === cat.slug
                  ? 'bg-[#013230] text-[#F3EBDD]'
                  : 'bg-[#FAF6EE] text-[#013230]/80 hover:bg-[#EDE4D3]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Compact Filter & Sort Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#013230]/10 pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#013230]/60">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters:
            </span>
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                inStockOnly
                  ? 'bg-[#FF6A1F] text-white'
                  : 'bg-[#FAF6EE] text-[#013230]/80 hover:bg-[#EDE4D3]'
              }`}
            >
              In Stock
            </button>
            <button
              type="button"
              onClick={() => setHighDiscountOnly((v) => !v)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                highDiscountOnly
                  ? 'bg-[#FF6A1F] text-white'
                  : 'bg-[#FAF6EE] text-[#013230]/80 hover:bg-[#EDE4D3]'
              }`}
            >
              15%+ Off
            </button>
            {query && (
              <button
                type="button"
                onClick={() => {
                  searchParams.delete('q');
                  setSearchParams(searchParams);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#013230]/10 px-2.5 text-xs font-medium text-[#013230]"
              >
                <span>&ldquo;{query}&rdquo;</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {(inStockOnly || highDiscountOnly || query) && (
              <button
                type="button"
                onClick={() => {
                  setInStockOnly(false);
                  setHighDiscountOnly(false);
                  if (query) {
                    searchParams.delete('q');
                    setSearchParams(searchParams);
                  }
                }}
                className="h-8 px-2 text-xs font-semibold text-[#FF6A1F] hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#013230]/70">
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort products"
              className="h-8 rounded-lg bg-[#FAF6EE] px-2.5 text-xs font-semibold text-[#013230] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            >
              <option value="relevance">Relevance</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Highest Discount</option>
            </select>
          </label>
        </div>

        {/* Responsive Product Grid: 2 cols mobile, 3 sm, 6 xl */}
        {!catalog ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-60 animate-pulse rounded-2xl bg-[#EAE0CE]" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF6EE] px-6 py-14 text-center">
            <p className="font-display text-lg font-bold text-[#013230]">No products match</p>
            <p className="mt-1 text-xs text-[#013230]/65">
              Try clearing a filter or exploring another aisle.
            </p>
            <button
              type="button"
              onClick={() => {
                setInStockOnly(false);
                setHighDiscountOnly(false);
                navigate('/category/all');
              }}
              className="mt-4 h-9 rounded-lg bg-[#013230] px-4 text-xs font-semibold text-[#F3EBDD]"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} onInspect={onInspectProduct} />
            ))}
          </div>
        )}
      </div>
    </ShopShell>
  );
}
