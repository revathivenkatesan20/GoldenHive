import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ClipboardList,
  Grid2x2,
  Heart,
  Home,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Tag,
  Trophy,
  Truck,
  User,
  X,
} from 'lucide-react';
import { formatINR } from '../api';
import { useCart } from '../context/CartContext';
import type { Product, PublicUser } from '../types';
import { MarketImage } from './MarketImage';

interface ShopShellProps {
  children: ReactNode;
  products: Product[];
  customerUser: PublicUser | null;
  onOpenCart: () => void;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onInspectProduct: (product: Product) => void;
}

export function ShopShell({
  children,
  products,
  customerUser,
  onOpenCart,
  onOpenAccount,
  onInspectProduct,
}: ShopShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    totalItems,
    subtotal,
    bounceKey,
    addToCart,
    deliveryLabel,
    deliveryEta,
    setDeliveryChoice,
    favouriteIds,
  } = useCart();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const userInitials = useMemo(() => {
    const name = customerUser?.name?.trim();
    if (!name) return '';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
  }, [customerUser?.name]);

  const userFirstName = useMemo(() => {
    const name = customerUser?.name?.trim();
    if (!name) return '';
    return name.split(/\s+/)[0] || name;
  }, [customerUser?.name]);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  const savedDeliveryOptions = useMemo(() => {
    const base = [
      { label: 'Home', eta: 'Same-day local delivery', detail: 'Express local delivery' },
      { label: 'Office', eta: 'Same-day local delivery', detail: 'Weekday desk drop-off' },
    ];
    if (!customerUser?.addresses?.length) return base;
    return customerUser.addresses.map((a) => ({
      label: a.label,
      eta: 'Same-day local delivery',
      detail: `${a.street}, ${a.city}`,
    }));
  }, [customerUser]);

  const isPath = (match: string) => {
    if (match === '/catalog') return location.pathname === '/catalog';
    if (match === '/categories') {
      return location.pathname === '/categories' || location.pathname.startsWith('/category');
    }
    return location.pathname === match;
  };

  return (
    /* Keep outer shell free of transform, filter, and overflow-hidden so position:fixed stays strictly pinned to the viewport */
    <div className="min-h-screen w-full bg-[#F3EBDD] text-[#013230]">
      {/* Universal Full-Height Slide-Over Sidebar Drawer (ALL Devices) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[60] bg-[#012422]/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Store navigation menu"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="fixed inset-y-0 left-0 z-[60] flex h-screen w-72 max-w-[85vw] flex-col justify-between border-r border-[#013230]/12 bg-[#FAF6EE] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Drawer Header */}
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#013230]/10 px-5">
                <Link
                  to="/catalog"
                  onClick={() => setDrawerOpen(false)}
                  className="whitespace-nowrap font-display text-xl font-bold tracking-tight text-[#013230]"
                >
                  GoldenHive
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#013230]/70 transition-colors hover:bg-[#EDE4D3] hover:text-[#013230]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Drawer Main Links (3D Store intentionally excluded from main nav list) */}
              <nav
                aria-label="Store navigation"
                className="flex flex-1 flex-col gap-1 overflow-y-auto p-3.5"
              >
                {[
                  { label: 'Home', to: '/catalog', icon: Home, active: isPath('/catalog') },
                  {
                    label: 'All Categories',
                    to: '/categories',
                    icon: Grid2x2,
                    active: isPath('/categories'),
                  },
                  {
                    label: 'Rewards & Milestones',
                    to: '/rewards',
                    icon: Trophy,
                    active: isPath('/rewards'),
                  },
                  {
                    label: 'Offers & Coupons',
                    to: '/offers',
                    icon: Tag,
                    active: isPath('/offers'),
                  },
                  {
                    label: 'Favourites',
                    to: '/favourites',
                    icon: Heart,
                    active: isPath('/favourites'),
                    count: favouriteIds.length,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
                        item.active
                          ? 'bg-[#013230] text-[#F3EBDD]'
                          : 'text-[#013230]/80 hover:bg-[#EDE4D3] hover:text-[#013230]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          item.active
                            ? 'text-[#FF6A1F]'
                            : item.to === '/favourites' && favouriteIds.length > 0
                              ? 'fill-[#FF6A1F] text-[#FF6A1F]'
                              : ''
                        }`}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {'count' in item && typeof item.count === 'number' && item.count > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                            item.active
                              ? 'bg-[#FF6A1F] text-[#F3EBDD]'
                              : 'bg-[#FF6A1F]/15 text-[#FF6A1F]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </Link>
                  );
                })}

                <div className="my-2.5 border-t border-[#013230]/10" />

                {[
                  { label: 'My Profile & Addresses', to: '/profile', icon: User },
                  { label: 'My Orders', to: '/orders', icon: ClipboardList },
                  { label: 'Track Order', to: '/track', icon: Truck },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = isPath(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-[13px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#013230] text-[#F3EBDD]'
                          : 'text-[#013230]/80 hover:bg-[#EDE4D3] hover:text-[#013230]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#FF6A1F]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Pinned Bottom Action: Exit to 3D Store */}
            <div className="shrink-0 border-t border-[#013230]/10 p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="flex h-11 w-full items-center gap-3 whitespace-nowrap rounded-xl bg-[#EDE4D3]/75 px-3.5 text-xs font-semibold text-[#013230] transition-colors hover:bg-[#E2D6BF]"
              >
                <LogOut className="h-4 w-4 shrink-0 rotate-180 text-[#FF6A1F]" />
                <span>Exit to 3D Store</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Sticky Top Navbar — Solid Opaque Cream + z-50 so scrolled cards and hero slide cleanly underneath */}
      <header className="sticky top-0 z-50 border-b border-[#013230]/12 bg-[#F3EBDD]/95 shadow-[0_1px_0_rgba(1,50,48,0.06)] backdrop-blur-md">
        <div className="flex h-16 w-full items-center justify-between gap-2.5 px-3.5 sm:gap-4 sm:px-6 lg:px-8">
          {/* Left: Hamburger button (ALWAYS visible on ALL devices) + GoldenHive Logo */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#013230]/12 bg-[#FAF6EE] text-[#013230] shadow-xs transition-colors hover:border-[#013230]/25 hover:bg-[#EDE4D3] active:scale-[0.97]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/catalog"
              className="whitespace-nowrap font-display text-lg font-bold tracking-tight text-[#013230] sm:text-xl"
            >
              GoldenHive
            </Link>
          </div>

          {/* Center: Inline Search Bar on Tablet/Desktop */}
          <div ref={searchWrapRef} className="relative hidden min-w-0 flex-1 md:block md:max-w-xl xl:max-w-2xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#013230]/50" />
            <input
              type="search"
              role="combobox"
              aria-expanded={searchFocused && searchQuery.trim().length > 0}
              aria-label="Search vegetables, masala, milk, snacks"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  setSearchFocused(false);
                  navigate(`/category/all?q=${encodeURIComponent(searchQuery.trim())}`);
                }
              }}
              placeholder="Search vegetables, masala, milk, snacks..."
              className="h-10 w-full rounded-xl border border-[#013230]/12 bg-[#FAF6EE] pl-10 pr-9 text-sm text-[#013230] shadow-xs placeholder:text-[#013230]/48 transition-colors focus:border-[#FF6A1F] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]/40"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#013230]/50 hover:bg-[#EDE4D3]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] shadow-2xl">
                {suggestions.length === 0 ? (
                  <p className="px-4 py-5 text-center text-xs text-[#013230]/65">
                    No matching products for &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#013230]/8">
                    {suggestions.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-[#F3EBDD]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate(`/product/${encodeURIComponent(p.id)}`);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <MarketImage
                            src={p.imageUrl}
                            alt={p.name}
                            title={p.name}
                            className="h-10 w-10 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#013230]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-[#013230]/55">
                              {p.categoryName} ·{' '}
                              <span className="font-mono font-medium text-[#013230]">
                                {formatINR(p.price)}
                              </span>
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => addToCart(p, undefined, 1, e.currentTarget)}
                          className="h-7 shrink-0 rounded-md bg-[#FF6A1F] px-2.5 text-[11px] font-semibold text-[#F3EBDD] hover:bg-[#E25711]"
                        >
                          Add
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right: Favourites + Basket + Profile/Sign-in Dropdown (last) */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <Link
              to="/favourites"
              aria-label={`Favourites${favouriteIds.length > 0 ? ` (${favouriteIds.length})` : ''}`}
              title="Favourites"
              className={`relative hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-colors sm:inline-flex ${
                isPath('/favourites')
                  ? 'border-[#FF6A1F] bg-[#FF6A1F]/12 text-[#FF6A1F]'
                  : 'border-[#013230]/12 bg-[#FAF6EE] text-[#013230] hover:border-[#013230]/25 hover:bg-[#EDE4D3]'
              }`}
            >
              <Heart
                className={`h-4.5 w-4.5 ${
                  favouriteIds.length > 0 ? 'fill-[#FF6A1F] text-[#FF6A1F]' : ''
                }`}
              />
              {favouriteIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#FF6A1F] px-1 font-mono text-[10px] font-bold leading-none text-[#FAF6EE] tabular-nums shadow-xs">
                  {favouriteIds.length}
                </span>
              )}
            </Link>

            <button
              key={bounceKey}
              type="button"
              data-basket-target="true"
              onClick={onOpenCart}
              className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#013230] px-3 text-xs font-semibold text-[#F3EBDD] shadow-xs transition-colors hover:bg-[#05423F] sm:px-4 sm:text-sm ${
                bounceKey > 0 ? 'animate-basket-bounce' : ''
              }`}
            >
              <ShoppingBasket className="h-4 w-4 text-[#FF6A1F]" />
              <span>Basket ({totalItems})</span>
              {totalItems > 0 && (
                <>
                  <span className="text-[#F3EBDD]/40" aria-hidden="true">
                    •
                  </span>
                  <span className="font-mono text-xs tabular-nums sm:text-[13px]">
                    {formatINR(subtotal)}
                  </span>
                </>
              )}
            </button>

            {/* Profile / Sign in Icon + Quick Dropdown (with Deliver To address switcher inside) */}
            <div ref={profileWrapRef} className="relative">
              <button
                type="button"
                aria-label={customerUser ? `Account menu for ${customerUser.name}` : 'Sign in or open account'}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((o) => !o)}
                className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-2.5 text-xs font-semibold shadow-xs transition-colors sm:px-3 ${
                  profileMenuOpen
                    ? 'border-[#013230] bg-[#EDE4D3] text-[#013230]'
                    : 'border-[#013230]/12 bg-[#FAF6EE] text-[#013230] hover:border-[#013230]/25 hover:bg-[#EDE4D3]'
                }`}
              >
                {customerUser ? (
                  <>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#013230] font-mono text-[10px] font-bold text-[#F3EBDD]">
                      {userInitials || <User className="h-3.5 w-3.5" />}
                    </span>
                    <span className="hidden max-w-[96px] truncate lg:inline">{userFirstName}</span>
                  </>
                ) : (
                  <>
                    <User className="h-4 w-4 shrink-0 text-[#013230]" />
                    <span className="hidden lg:inline">Sign in</span>
                  </>
                )}
                <ChevronDown
                  className={`hidden h-3.5 w-3.5 text-[#013230]/55 transition-transform lg:inline ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account actions"
                  className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-2 shadow-xl"
                >
                  {/* Header: Compact CTA or User Identity */}
                  {customerUser ? (
                    <div className="border-b border-[#013230]/10 px-2 pb-2 pt-0.5">
                      <p className="truncate text-xs font-bold text-[#013230]">
                        {customerUser.name}
                      </p>
                      <p className="truncate text-[11px] text-[#013230]/60">
                        {customerUser.email}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenAccount('orders');
                      }}
                      className="mb-2 flex h-9 w-full items-center justify-center rounded-xl bg-[#FF6A1F] text-xs font-semibold text-[#FAF6EE] transition-colors hover:bg-[#E25711]"
                    >
                      Sign in / Register
                    </button>
                  )}

                  {/* Compact Inline Address Pill Switcher */}
                  <div className="border-b border-[#013230]/10 px-1 py-2">
                    <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#013230]/65">
                        <MapPin className="h-3 w-3 text-[#FF6A1F]" />
                        <span>Deliver to</span>
                      </span>
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="text-[10.5px] font-semibold text-[#FF6A1F] hover:underline"
                      >
                        Manage
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {savedDeliveryOptions.map((opt) => {
                        const active = deliveryLabel === opt.label;
                        return (
                          <button
                            key={`${opt.label}-${opt.detail}`}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            title={opt.detail}
                            onClick={() => setDeliveryChoice(opt.label, opt.eta)}
                            className={`h-7 flex-1 min-w-[68px] truncate rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-[#013230] text-[#F3EBDD]'
                                : 'bg-[#F3EBDD] text-[#013230]/80 hover:bg-[#EDE4D3]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Concise Account Links -> Dedicated Full Pages */}
                  <div className="pt-1">
                    {[
                      { label: 'Profile', to: '/profile', icon: User },
                      { label: 'My Orders', to: '/orders', icon: ClipboardList },
                      { label: 'Track Order', to: '/track', icon: Truck },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex h-8.5 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-[#013230]/85 transition-colors hover:bg-[#EDE4D3] hover:text-[#013230]"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[#013230]/60" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  {customerUser?.role === 'admin' && (
                    <div className="border-t border-[#013230]/10 pt-1">
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex h-8.5 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[11.5px] font-semibold text-[#013230] transition-colors hover:bg-[#EDE4D3]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#FF6A1F]" />
                        <span>Admin Console</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Search Row right below header on Mobile (< md) */}
        <div className="border-t border-[#013230]/8 px-3.5 py-2 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#013230]/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  navigate(`/category/all?q=${encodeURIComponent(searchQuery.trim())}`);
                }
              }}
              placeholder="Search vegetables, masala, milk, snacks..."
              aria-label="Search products"
              className="h-9 w-full rounded-lg bg-[#FAF6EE] pl-9 pr-8 text-xs text-[#013230] placeholder:text-[#013230]/50 focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#013230]/50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {searchQuery.trim().length > 0 && suggestions.length > 0 && (
            <div className="mt-2 max-h-60 overflow-y-auto rounded-xl border border-[#013230]/12 bg-[#FAF6EE] shadow-lg">
              {suggestions.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2.5 border-b border-[#013230]/8 px-3 py-2 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      navigate(`/product/${encodeURIComponent(p.id)}`);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <MarketImage
                      src={p.imageUrl}
                      alt={p.name}
                      title={p.name}
                      className="h-9 w-9 shrink-0 rounded-md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{p.name}</p>
                      <p className="font-mono text-[11px] text-[#013230]/70">
                        {formatINR(p.price)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => addToCart(p, undefined, 1, e.currentTarget)}
                    className="h-7 shrink-0 rounded-md bg-[#FF6A1F] px-2.5 text-[11px] font-semibold text-[#F3EBDD]"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Scrollable Content (overflow-x-clip prevents horizontal bleed without breaking fixed elements) */}
      <main
        className={`w-full min-w-0 overflow-x-clip px-3.5 pt-4 sm:px-6 sm:pt-6 lg:px-8 ${
          totalItems > 0 ? 'pb-40 md:pb-10' : 'pb-28 md:pb-10'
        }`}
      >
        {children}
      </main>

      {/* Floating Cart Pill Bar right above Fixed Mobile Bottom Nav when cart has items */}
      {totalItems > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 md:hidden">
          <button
            type="button"
            onClick={onOpenCart}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-[#FF6A1F] px-4 text-sm font-semibold text-white shadow-xl active:scale-[0.99]"
          >
            <span className="font-mono text-xs tabular-nums">
              {totalItems} {totalItems === 1 ? 'item' : 'items'} • {formatINR(subtotal)}
            </span>
            <span className="inline-flex items-center gap-1.5 border-l border-white/30 pl-3 text-xs font-bold">
              View Basket
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Strictly Fixed Mobile Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#013230]/12 bg-[#FAF6EE] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(1,50,48,0.06)] md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          <Link
            to="/catalog"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
              isPath('/catalog') ? 'text-[#013230]' : 'text-[#013230]/50'
            }`}
          >
            <span
              className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                isPath('/catalog') ? 'bg-[#013230] text-[#F3EBDD]' : ''
              }`}
            >
              <Home className="h-4 w-4" />
            </span>
            <span>Home</span>
          </Link>

          <Link
            to="/categories"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
              isPath('/categories') ? 'text-[#013230]' : 'text-[#013230]/50'
            }`}
          >
            <span
              className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                isPath('/categories') ? 'bg-[#013230] text-[#F3EBDD]' : ''
              }`}
            >
              <Grid2x2 className="h-4 w-4" />
            </span>
            <span>Categories</span>
          </Link>

          <Link
            to="/rewards"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
              isPath('/rewards') ? 'text-[#013230]' : 'text-[#013230]/50'
            }`}
          >
            <span
              className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                isPath('/rewards') ? 'bg-[#013230] text-[#FF8A4C]' : ''
              }`}
            >
              <Trophy className="h-4 w-4" />
            </span>
            <span>Rewards</span>
          </Link>

          <button
            type="button"
            onClick={() => onOpenAccount('orders')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[#013230]/50 transition-colors active:text-[#013230]"
          >
            <span className="flex h-7 w-12 items-center justify-center rounded-full">
              <ClipboardList className="h-4 w-4" />
            </span>
            <span>Orders</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAccount('profile')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[#013230]/50 transition-colors active:text-[#013230]"
          >
            <span className="flex h-7 w-12 items-center justify-center rounded-full">
              <User className="h-4 w-4" />
            </span>
            <span>Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
