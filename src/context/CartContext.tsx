import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, Product } from '../types';

export interface FlyParticle {
  id: number;
  imageUrl: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  bounceKey: number;
  pendingCouponCode: string | null;
  freeDeliveryPass: boolean;
  sessionOrdersCount: number;
  sessionTotalSpent: number;
  deliveryLabel: string;
  deliveryEta: string;
  favouriteIds: string[];
  flyParticles: FlyParticle[];
  addToCart: (
    product: Product,
    variantLabel?: string,
    quantity?: number,
    sourceEl?: HTMLElement | null,
  ) => void;
  addFreebieToCart: (product: Product) => void;
  updateQty: (productId: string, variantLabel: string, delta: number, isFreebie?: boolean) => void;
  removeItem: (productId: string, variantLabel: string, isFreebie?: boolean) => void;
  clearCart: () => void;
  getItemQty: (productId: string, variantLabel: string) => number;
  toggleFavourite: (productId: string, productName?: string) => void;
  isFavourite: (productId: string) => boolean;
  removeFlyParticle: (id: number) => void;
  applyCouponAndOpen: (code: string) => void;
  claimFreeDeliveryPass: () => void;
  recordSessionOrder: (totalAmount: number) => void;
  consumePendingCoupon: () => void;
  setDeliveryChoice: (label: string, eta: string) => void;
}

const FAVOURITES_KEY = 'goldenhive_favourites_v1';

const CartContext = createContext<CartContextValue | null>(null);

interface CartProviderProps {
  children: ReactNode;
  onNotify: (message: string) => void;
  onRequestOpenCart: () => void;
}

export function CartProvider({ children, onNotify, onRequestOpenCart }: CartProviderProps) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [bounceKey, setBounceKey] = useState(0);
  const [pendingCouponCode, setPendingCouponCode] = useState<string | null>(null);
  const [freeDeliveryPass, setFreeDeliveryPass] = useState(false);
  const [sessionOrdersCount, setSessionOrdersCount] = useState(0);
  const [sessionTotalSpent, setSessionTotalSpent] = useState(0);
  const [deliveryLabel, setDeliveryLabel] = useState('Home');
  const [deliveryEta, setDeliveryEta] = useState('Same-day local delivery');
  const [flyParticles, setFlyParticles] = useState<FlyParticle[]>([]);

  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(FAVOURITES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(favouriteIds));
    } catch {
      // Ignore storage errors
    }
  }, [favouriteIds]);

  const triggerBounce = useCallback(() => {
    setBounceKey((k) => k + 1);
  }, []);

  const removeFlyParticle = useCallback((id: number) => {
    setFlyParticles((prev) => prev.filter((p) => p.id !== id));
    triggerBounce();
  }, [triggerBounce]);

  const spawnFlyToCart = useCallback((imageUrl: string, sourceEl?: HTMLElement | null) => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !sourceEl
    ) {
      return false;
    }

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-basket-target="true"]'),
    );
    const target = targets.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (!target) return false;

    const srcRect = sourceEl.getBoundingClientRect();
    const tgtRect = target.getBoundingClientRect();
    const id = Date.now() + Math.floor(Math.random() * 10000);

    setFlyParticles((prev) => [
      ...prev.slice(-4),
      {
        id,
        imageUrl,
        startX: srcRect.left + srcRect.width / 2,
        startY: srcRect.top + srcRect.height / 2,
        endX: tgtRect.left + tgtRect.width / 2,
        endY: tgtRect.top + tgtRect.height / 2,
      },
    ]);
    return true;
  }, []);

  const addToCart = useCallback(
    (product: Product, variantLabel?: string, quantity = 1, sourceEl?: HTMLElement | null) => {
      const variant =
        product.variants.find((v) => v.label === variantLabel) || product.variants[0];
      const label = variant?.label || 'Standard';
      const unitPrice = variant?.price ?? product.price;
      const origPrice = variant?.originalPrice ?? product.originalPrice;
      const maxStock = variant?.stock ?? product.stock;

      if (maxStock < 1) {
        onNotify(`${product.name} is out of stock.`);
        return;
      }

      setItems((prev) => {
        const idx = prev.findIndex(
          (item) =>
            !item.isFreebie && item.productId === product.id && item.variantLabel === label,
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(maxStock, updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            imageUrl: product.imageUrl,
            categoryName: product.categoryName,
            variantLabel: label,
            unitPrice,
            originalPrice: origPrice,
            quantity: Math.min(maxStock, quantity),
            maxStock,
          },
        ];
      });

      const animated = spawnFlyToCart(product.imageUrl, sourceEl);
      if (!animated) {
        triggerBounce();
      }
      onNotify(`Added ${product.name} (${label})`);
    },
    [onNotify, spawnFlyToCart, triggerBounce],
  );

  const addFreebieToCart = useCallback(
    (product: Product) => {
      const variant = product.variants[0];
      const label = variant?.label || 'Standard';
      const origPrice = variant?.price ?? product.price;
      const maxStock = variant?.stock ?? product.stock;

      if (maxStock < 1) {
        onNotify(`${product.name} is out of stock.`);
        return;
      }

      setItems((prev) => {
        const withoutOldFreebie = prev.filter((item) => !item.isFreebie);
        return [
          ...withoutOldFreebie,
          {
            productId: product.id,
            name: product.name,
            imageUrl: product.imageUrl,
            categoryName: product.categoryName,
            variantLabel: label,
            unitPrice: 0,
            originalPrice: origPrice,
            quantity: 1,
            maxStock: 1,
            isFreebie: true,
          },
        ];
      });
      triggerBounce();
      onNotify(`Free reward added: ${product.name} (₹0)`);
      onRequestOpenCart();
    },
    [onNotify, onRequestOpenCart, triggerBounce],
  );

  const updateQty = useCallback(
    (productId: string, variantLabel: string, delta: number, isFreebie = false) => {
      setItems((prev) =>
        prev
          .map((item) => {
            if (
              Boolean(item.isFreebie) !== Boolean(isFreebie) ||
              item.productId !== productId ||
              item.variantLabel !== variantLabel
            ) {
              return item;
            }
            if (item.isFreebie && delta > 0) return item;
            const next = item.quantity + delta;
            if (next < 1) return null;
            return { ...item, quantity: Math.min(item.maxStock, next) };
          })
          .filter((x): x is CartItem => x !== null),
      );
      if (delta > 0 && !isFreebie) triggerBounce();
    },
    [triggerBounce],
  );

  const removeItem = useCallback((productId: string, variantLabel: string, isFreebie = false) => {
    setItems((prev) =>
      prev.filter(
        (item) =>
          !(
            Boolean(item.isFreebie) === Boolean(isFreebie) &&
            item.productId === productId &&
            item.variantLabel === variantLabel
          ),
      ),
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const getItemQty = useCallback(
    (productId: string, variantLabel: string) => {
      const found = items.find(
        (item) =>
          !item.isFreebie && item.productId === productId && item.variantLabel === variantLabel,
      );
      return found ? found.quantity : 0;
    },
    [items],
  );

  const toggleFavourite = useCallback(
    (productId: string, productName?: string) => {
      setFavouriteIds((prev) => {
        const exists = prev.includes(productId);
        if (exists) {
          onNotify(productName ? `Removed ${productName} from favourites` : 'Removed from favourites');
          return prev.filter((id) => id !== productId);
        }
        onNotify(productName ? `Saved ${productName} to favourites` : 'Saved to favourites');
        return [productId, ...prev];
      });
    },
    [onNotify],
  );

  const isFavourite = useCallback(
    (productId: string) => favouriteIds.includes(productId),
    [favouriteIds],
  );

  const applyCouponAndOpen = useCallback(
    (code: string) => {
      setPendingCouponCode(code.toUpperCase());
      onNotify(`Coupon ${code.toUpperCase()} ready in basket`);
      onRequestOpenCart();
    },
    [onNotify, onRequestOpenCart],
  );

  const claimFreeDeliveryPass = useCallback(() => {
    setFreeDeliveryPass(true);
    onNotify('Free Delivery Pass applied to your basket');
    onRequestOpenCart();
  }, [onNotify, onRequestOpenCart]);

  const recordSessionOrder = useCallback((totalAmount: number) => {
    setSessionOrdersCount((c) => c + 1);
    setSessionTotalSpent((s) => s + Math.max(0, totalAmount));
  }, []);

  const consumePendingCoupon = useCallback(() => {
    setPendingCouponCode(null);
  }, []);

  const setDeliveryChoice = useCallback((label: string, eta: string) => {
    setDeliveryLabel(label);
    setDeliveryEta(eta);
  }, []);

  const totalItems = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems,
      subtotal,
      bounceKey,
      pendingCouponCode,
      freeDeliveryPass,
      sessionOrdersCount,
      sessionTotalSpent,
      deliveryLabel,
      deliveryEta,
      favouriteIds,
      flyParticles,
      addToCart,
      addFreebieToCart,
      updateQty,
      removeItem,
      clearCart,
      getItemQty,
      toggleFavourite,
      isFavourite,
      removeFlyParticle,
      applyCouponAndOpen,
      claimFreeDeliveryPass,
      recordSessionOrder,
      consumePendingCoupon,
      setDeliveryChoice,
    }),
    [
      items,
      totalItems,
      subtotal,
      bounceKey,
      pendingCouponCode,
      freeDeliveryPass,
      sessionOrdersCount,
      sessionTotalSpent,
      deliveryLabel,
      deliveryEta,
      favouriteIds,
      flyParticles,
      addToCart,
      addFreebieToCart,
      updateQty,
      removeItem,
      clearCart,
      getItemQty,
      toggleFavourite,
      isFavourite,
      removeFlyParticle,
      applyCouponAndOpen,
      claimFreeDeliveryPass,
      recordSessionOrder,
      consumePendingCoupon,
      setDeliveryChoice,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
