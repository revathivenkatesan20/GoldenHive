import { useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { Check } from 'lucide-react';
import { api, type CatalogResponse } from './api';
import { AccountModal, type AccountTab } from './components/AccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { FlyToCartLayer } from './components/FlyToCartLayer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartProvider, useCart } from './context/CartContext';
import { CatalogPage } from './pages/CatalogPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryPage } from './pages/CategoryPage';
import { FavouritesPage } from './pages/FavouritesPage';
import { LandingPage } from './pages/LandingPage';
import { OffersPage } from './pages/OffersPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProfilePage } from './pages/ProfilePage';
import { RewardsPage } from './pages/RewardsPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import type { Product, PublicUser } from './types';

function CatalogRouteBridge(props: {
  catalog: CatalogResponse | null;
  loadError: string;
  customerUser: PublicUser | null;
  onOpenAccount: (tab?: AccountTab) => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}) {
  const [searchParams] = useSearchParams();
  const legacyCategory = searchParams.get('category');
  if (legacyCategory) {
    return <Navigate to={`/category/${encodeURIComponent(legacyCategory)}`} replace />;
  }
  return <CatalogPage {...props} />;
}

function AppRoutes() {
  const navigate = useNavigate();
  const {
    items,
    pendingCouponCode,
    freeDeliveryPass,
    addToCart,
    updateQty,
    removeItem,
    clearCart,
    recordSessionOrder,
    consumePendingCoupon,
  } = useCart();

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loadError, setLoadError] = useState('');

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountTab>('orders');
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<PublicUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  const openAccount = useCallback((tab: AccountTab = 'orders') => {
    setAccountTab(tab);
    setAccountOpen(true);
  }, []);

  const inspectProduct = useCallback(
    (product: Product) => {
      navigate(`/product/${encodeURIComponent(product.id)}`);
    },
    [navigate],
  );

  const loadCatalog = useCallback(async () => {
    try {
      const data = await api.getCatalog();
      setCatalog(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load store catalog.');
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const categories = catalog?.categories || [];
  const freeThreshold = catalog?.delivery.freeThreshold ?? 599;
  const flatCharge = catalog?.delivery.flatCharge ?? 49;

  const handleCopyCoupon = useCallback(
    (code: string) => {
      navigator.clipboard?.writeText(code).catch(() => {});
      setCopiedCode(code);
      showToast(`Coupon ${code} copied`);
      window.setTimeout(() => setCopiedCode(''), 2000);
    },
    [showToast],
  );

  useEffect(() => {
    const onOpen = () => setCartOpen(true);
    window.addEventListener('goldenhive:open-cart', onOpen);
    return () => window.removeEventListener('goldenhive:open-cart', onOpen);
  }, []);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) showToast(detail);
    };
    window.addEventListener('goldenhive:toast', onToast);
    return () => window.removeEventListener('goldenhive:toast', onToast);
  }, [showToast]);

  return (
    <>
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-lg bg-[#013230] px-4 py-2.5 text-xs font-medium text-[#F3EBDD] shadow-xl md:bottom-5 md:right-5"
        >
          <Check className="h-4 w-4 text-[#FF6A1F]" />
          <span>{toast}</span>
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              categories={categories}
              loadError={loadError}
              customerUser={customerUser}
              onOpenAccount={() => openAccount('orders')}
            />
          }
        />

        <Route
          path="/catalog"
          element={
            <CatalogRouteBridge
              catalog={catalog}
              loadError={loadError}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/categories"
          element={
            <CategoriesPage
              catalog={catalog}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/category/:slug"
          element={
            <CategoryPage
              catalog={catalog}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/product/:id"
          element={
            <ProductDetailPage
              catalog={catalog}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/favourites"
          element={
            <FavouritesPage
              catalog={catalog}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/rewards"
          element={
            <RewardsPage
              catalog={catalog}
              customerUser={customerUser}
              customerToken={customerToken}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/offers"
          element={
            <OffersPage
              catalog={catalog}
              customerUser={customerUser}
              copiedCode={copiedCode}
              onCopyCoupon={handleCopyCoupon}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/profile"
          element={
            <ProfilePage
              catalog={catalog}
              customerUser={customerUser}
              customerToken={customerToken}
              onUserUpdate={setCustomerUser}
              onLogout={() => {
                setCustomerToken(null);
                setCustomerUser(null);
                setAdminToken(null);
                showToast('Signed out.');
                navigate('/catalog');
              }}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/orders"
          element={
            <OrdersPage
              catalog={catalog}
              customerUser={customerUser}
              customerToken={customerToken}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/track"
          element={
            <TrackOrderPage
              catalog={catalog}
              customerUser={customerUser}
              onOpenAccount={openAccount}
              onOpenCart={() => setCartOpen(true)}
              onInspectProduct={inspectProduct}
            />
          }
        />

        <Route
          path="/admin"
          element={
            <AdminDashboard
              adminToken={adminToken}
              onAdminTokenChange={(nextToken) => {
                setAdminToken(nextToken);
                if (!nextToken && customerUser?.role === 'admin') {
                  setCustomerToken(null);
                  setCustomerUser(null);
                }
              }}
              onCatalogMutated={loadCatalog}
              onBackToStore={() => navigate('/')}
            />
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ProductDetailModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={items}
        freeThreshold={freeThreshold}
        flatCharge={flatCharge}
        user={customerUser}
        token={customerToken}
        razorpayConfigured={Boolean(catalog?.integrations.razorpayConfigured)}
        freeDeliveryPass={freeDeliveryPass}
        preselectedCouponCode={pendingCouponCode}
        onConsumePendingCoupon={consumePendingCoupon}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateQty}
        onRemoveItem={removeItem}
        onClearCart={clearCart}
        onOrderCreated={(order) => {
          recordSessionOrder(order.totalAmount);
          loadCatalog();
        }}
      />

      <AccountModal
        open={accountOpen}
        user={customerUser}
        token={customerToken}
        initialTab={accountTab}
        onClose={() => setAccountOpen(false)}
        onAuthSuccess={(tok, usr) => {
          setCustomerToken(tok);
          setCustomerUser(usr);
          if (usr.role === 'admin') {
            setAdminToken(tok);
            setAccountOpen(false);
            navigate('/admin');
            showToast(`Welcome back, ${usr.name}. Opening Admin Console.`);
          } else {
            setAdminToken(null);
          }
        }}
        onUserUpdate={setCustomerUser}
        onLogout={() => {
          setCustomerToken(null);
          setCustomerUser(null);
          setAdminToken(null);
          showToast('Signed out.');
        }}
      />
    </>
  );
}

export default function App() {
  const handleNotify = useCallback((message: string) => {
    window.dispatchEvent(new CustomEvent('goldenhive:toast', { detail: message }));
  }, []);

  const handleRequestOpenCart = useCallback(() => {
    window.dispatchEvent(new CustomEvent('goldenhive:open-cart'));
  }, []);

  return (
    <BrowserRouter>
      <CartProvider onNotify={handleNotify} onRequestOpenCart={handleRequestOpenCart}>
        <AppRoutes />
        <FlyToCartLayer />
      </CartProvider>
    </BrowserRouter>
  );
}
