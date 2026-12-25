import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Heart } from 'lucide-react';
import type { CatalogResponse } from '../api';
import { useCart } from '../context/CartContext';
import type { Product, PublicUser } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ShopShell } from '../components/ShopShell';

interface FavouritesPageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

export function FavouritesPage({
  catalog,
  customerUser,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: FavouritesPageProps) {
  const navigate = useNavigate();
  const { favouriteIds } = useCart();
  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/catalog');
  };

  const allActiveProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const favProducts = useMemo(
    () =>
      favouriteIds
        .map((id) => allActiveProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [allActiveProducts, favouriteIds],
  );

  return (
    <ShopShell
      products={allActiveProducts}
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
              Favourites
            </h1>
            <p className="mt-0.5 text-xs text-[#013230]/65 sm:text-sm">
              Your saved daily picks for faster reordering
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#013230]/70 tabular-nums">
            {favProducts.length} {favProducts.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {favProducts.length === 0 ? (
          <div className="rounded-3xl border border-[#013230]/10 bg-[#FAF6EE] px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EBDD] text-[#FF6A1F]">
              <Heart className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-[#013230]">
              No favourites saved yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#013230]/68">
              Tap the heart icon on any product card to save it here for quick one-tap checkout.
            </p>
            <Link
              to="/catalog"
              className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#013230] px-6 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
            >
              <span>Browse Essentials</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-6">
            {favProducts.map((product) => (
              <ProductCard key={product.id} product={product} onInspect={onInspectProduct} />
            ))}
          </div>
        )}
      </div>
    </ShopShell>
  );
}
