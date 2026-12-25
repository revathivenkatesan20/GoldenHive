import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatINR } from '../api';
import { useCart } from '../context/CartContext';
import type { Product } from '../types';
import { HeartBurstButton } from './HeartBurstButton';
import { MarketImage } from './MarketImage';

interface ProductCardProps {
  product: Product;
  onInspect?: (product: Product) => void;
  className?: string;
}

export function ProductCard({ product, className = '' }: ProductCardProps) {
  const { addToCart, updateQty, getItemQty, toggleFavourite, isFavourite } = useCart();

  // Always default to first pack size and quantity = 1 (no dropdown clutter on card)
  const variant = product.variants[0];
  const label = variant?.label || 'Standard';
  const price = variant?.price ?? product.price;
  const origPrice = variant?.originalPrice ?? product.originalPrice;
  const stock = variant?.stock ?? product.stock;
  const discount = origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0;
  const savings = origPrice > price ? Math.round(origPrice - price) : 0;
  const variantCount = product.variants?.length || 1;
  const qtyInCart = getItemQty(product.id, label);
  const fav = isFavourite(product.id);
  const productUrl = `/product/${encodeURIComponent(product.id)}`;

  return (
    <article
      className={`group flex flex-col rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#013230]/28 hover:shadow-[0_12px_26px_rgba(1,50,48,0.09)] ${className}`}
    >
      {/* Clean Image Frame: inner overflow-hidden clips zoom while allowing heart burst to sparkle outside */}
      <div className="relative aspect-[4/3] w-full">
        <div className="h-full w-full overflow-hidden rounded-t-2xl bg-[#F3EBDD]">
          <Link
            to={productUrl}
            aria-label={`View details for ${product.name}`}
            className="block h-full w-full"
          >
            <MarketImage
              src={product.imageUrl}
              alt={product.name}
              title={product.name}
              category={product.categoryName}
              className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.04] ${
                stock < 1 ? 'opacity-55 grayscale-[30%]' : ''
              }`}
            />
          </Link>
        </div>

        {stock < 1 ? (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-[#013230]/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#F3EBDD]">
            Out of stock
          </span>
        ) : (
          discount > 0 && (
            <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-[#FF6A1F] px-2 py-0.5 font-mono text-[10px] font-bold leading-tight text-[#FAF6EE] shadow-xs">
              {discount}% OFF
            </span>
          )
        )}

        <HeartBurstButton
          active={fav}
          onToggle={() => toggleFavourite(product.id, product.name)}
          ariaLabel={
            fav ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`
          }
          size="sm"
          className="absolute right-2.5 top-2.5 z-20"
        />
      </div>

      {/* Vertical Scannable Content */}
      <div className="flex flex-1 flex-col p-3.5">
        {/* Subtle Category Eyebrow + Variant Count Hint */}
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-[#013230]/48">
            {product.categoryName}
          </span>
          {variantCount > 1 && (
            <span className="shrink-0 rounded-md bg-[#EDE4D3] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#013230]/70">
              {variantCount} sizes
            </span>
          )}
        </div>

        {/* Product Name (max 2 lines) */}
        <h3 className="mt-1 line-clamp-2 min-h-[2.35rem] font-sans text-[13.5px] font-semibold leading-snug text-[#013230]">
          <Link to={productUrl} className="transition-colors hover:text-[#FF6A1F]">
            {product.name}
          </Link>
        </h3>

        {/* Pack size + Stock Clarity */}
        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[11px] text-[#013230]/60">
          <span className="truncate">{label}</span>
          {stock > 0 && stock <= 6 ? (
            <span className="shrink-0 rounded-full bg-[#FF6A1F]/12 px-2 py-0.5 text-[10px] font-semibold text-[#E25711]">
              Only {stock} left
            </span>
          ) : stock > 6 ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-[#1F6E4A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#248A5B]" aria-hidden="true" />
              In stock
            </span>
          ) : null}
        </div>

        {/* Bold Price + Strikethrough MRP + Savings Pill */}
        <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5 leading-none">
          <span className="font-mono text-base font-bold text-[#013230] tabular-nums">
            {formatINR(price)}
          </span>
          {origPrice > price && (
            <span className="font-mono text-[11px] text-[#013230]/42 line-through tabular-nums">
              {formatINR(origPrice)}
            </span>
          )}
          {savings > 0 && (
            <span className="ml-auto rounded-md bg-[#013230]/6 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#013230]/75 tabular-nums">
              Save {formatINR(savings)}
            </span>
          )}
        </div>

        {/* Full-Width Bottom "Add to cart" button -> morphs into live - 1 + stepper */}
        <div className="mt-auto pt-3">
          {stock < 1 ? (
            <div className="flex h-9 w-full items-center justify-center rounded-xl bg-[#E8DFCE] text-xs font-semibold text-[#013230]/50">
              Out of Stock
            </div>
          ) : qtyInCart === 0 ? (
            <button
              type="button"
              onClick={(e) => addToCart(product, label, 1, e.currentTarget)}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#013230] text-xs font-semibold text-[#F3EBDD] transition-colors duration-150 hover:bg-[#FF6A1F] active:scale-[0.98]"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Add to cart</span>
            </button>
          ) : (
            <div
              className="grid h-9 w-full grid-cols-3 items-center overflow-hidden rounded-xl bg-[#013230] text-[#F3EBDD]"
              aria-label={`Quantity for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => updateQty(product.id, label, -1)}
                aria-label={`Decrease quantity of ${product.name}`}
                className="flex h-full items-center justify-center transition-colors hover:bg-[#FF6A1F]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-center font-mono text-xs font-bold tabular-nums">
                {qtyInCart}
              </span>
              <button
                type="button"
                disabled={qtyInCart >= stock}
                onClick={(e) => addToCart(product, label, 1, e.currentTarget)}
                aria-label={`Increase quantity of ${product.name}`}
                className="flex h-full items-center justify-center transition-colors hover:bg-[#FF6A1F] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
