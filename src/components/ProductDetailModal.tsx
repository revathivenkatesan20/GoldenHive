import { useState, useEffect } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { formatINR } from '../api';
import type { Product } from '../types';
import { MarketImage } from './MarketImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variantLabel: string, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setSelectedVariantIdx(0);
    setQty(1);
  }, [product?.id]);

  if (!product) return null;

  const variant = product.variants[selectedVariantIdx] || product.variants[0];
  const currentPrice = variant ? variant.price : product.price;
  const origPrice = variant ? variant.originalPrice : product.originalPrice;
  const discountPct =
    origPrice > currentPrice ? Math.round(((origPrice - currentPrice) / origPrice) * 100) : 0;
  const stockLeft = variant ? variant.stock : product.stock;

  const handleAdd = () => {
    onAddToCart(product, variant?.label || 'Standard', qty);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#012422]/75 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-2xl bg-[#F3EBDD] text-[#013230] shadow-2xl md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#013230] md:col-span-6">
          <MarketImage
            src={product.imageUrl}
            alt={product.name}
            title={product.name}
            category={product.categoryName}
            className="aspect-[4/3] h-full w-full md:aspect-auto"
          />
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-medium text-[#013230]/70">
                {product.categoryName} <span aria-hidden="true">·</span> SKU {product.sku}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#013230]/15 text-[#013230] hover:bg-[#013230]/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2
              id="pdp-title"
              className="mt-2 font-display text-2xl font-bold leading-tight text-[#013230] sm:text-3xl"
            >
              {product.name}
            </h2>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-[#013230] tabular-nums">
                {formatINR(currentPrice)}
              </span>
              {origPrice > currentPrice && (
                <>
                  <span className="font-mono text-sm text-[#013230]/50 line-through tabular-nums">
                    {formatINR(origPrice)}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#FF6A1F]">
                    {discountPct}% off
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#013230]/80">{product.description}</p>

            <div className="mt-5 border-t border-[#013230]/12 pt-4">
              <p className="text-xs font-semibold text-[#013230]">Key Benefits</p>
              <ul className="mt-2 space-y-1.5">
                {product.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2 text-xs text-[#013230]/80">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold text-[#013230]">
                Size / Weight <span className="font-normal text-[#013230]/60">({stockLeft} available)</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((v, idx) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => {
                      setSelectedVariantIdx(idx);
                      setQty(1);
                    }}
                    className={`h-9 rounded-md border px-3 text-xs font-medium transition-colors ${
                      selectedVariantIdx === idx
                        ? 'border-[#013230] bg-[#013230] text-[#F3EBDD]'
                        : 'border-[#013230]/20 bg-[#FAF6EE] text-[#013230] hover:border-[#013230]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-7 flex items-center gap-3 border-t border-[#013230]/12 pt-5">
            <div className="inline-flex h-11 items-center rounded-md border border-[#013230]/20 bg-[#FAF6EE]">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-full w-10 items-center justify-center hover:bg-[#013230]/5"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(stockLeft, q + 1))}
                aria-label="Increase quantity"
                disabled={qty >= stockLeft}
                className="flex h-full w-10 items-center justify-center hover:bg-[#013230]/5 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={stockLeft < 1}
              className="h-11 flex-1 rounded-md bg-[#FF6A1F] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#E25711] disabled:opacity-50"
            >
              {stockLeft < 1 ? 'Out of Stock' : `Add to Basket · ${formatINR(currentPrice * qty)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
