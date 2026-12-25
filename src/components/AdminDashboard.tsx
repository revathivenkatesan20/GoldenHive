import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Check,
  Copy,
  Download,
  Edit3,
  FolderTree,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { api, formatINR, type AdminOverviewResponse } from '../api';
import type { OrderStatus, Product } from '../types';
import {
  buildOrderStatusMessage,
  buildWhatsAppDesktopUrl,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { MarketImage } from './MarketImage';
import { AnimatedKpiCard } from './admin/AnimatedKpiCard';
import { OverviewSnapshots } from './admin/OverviewSnapshots';
import { SalesPerformanceChart, type SalesPeriod } from './admin/SalesPerformanceChart';

interface AdminDashboardProps {
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onCatalogMutated: () => void;
  onBackToStore: () => void;
}

type AdminTab = 'sales' | 'products' | 'orders' | 'categories' | 'customers' | 'whatsapp';

const ORDER_STATUSES: OrderStatus[] = [
  'Placed',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'sales', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products & Stock', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'whatsapp', label: 'WhatsApp Alerts', icon: MessageSquare },
];

export function AdminDashboard({
  adminToken,
  onAdminTokenChange,
  onCatalogMutated,
  onBackToStore,
}: AdminDashboardProps) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('sales');
  const [period, setPeriod] = useState<SalesPeriod>('daily');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState('');
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'All'>('All');

  // Shell controls
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pBenefits, setPBenefits] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pOriginalPrice, setPOriginalPrice] = useState('');
  const [pStock, setPStock] = useState('');
  const [pUnitLabel, setPUnitLabel] = useState('500 g');
  const [pImageUrl, setPImageUrl] = useState('');

  // Category form state
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cColor, setCColor] = useState('#FF6A1F');

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  const [copiedWaId, setCopiedWaId] = useState<string | null>(null);

  const copyWhatsAppMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWaId(id);
      notify('Order details copied — paste in your open WhatsApp chat.');
      window.setTimeout(() => {
        setCopiedWaId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      notify('Could not copy automatically. Please copy from the message text.');
    }
  };

  const openWhatsAppTab = (url: string) => {
    const win = window.open(url, 'goldenhive_whatsapp');
    if (win) win.focus();
  };

  const loadOverview = useCallback(
    async (token: string) => {
      setLoadingData(true);
      try {
        const data = await api.getAdminOverview(token);
        setOverview(data);
        if (data.categories.length > 0) {
          setPCategoryId((prev) => prev || data.categories[0].id);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Session expired. Please sign in again.',
        );
        onAdminTokenChange(null);
      } finally {
        setLoadingData(false);
      }
    },
    [onAdminTokenChange],
  );

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => setNeedsSetup(res.needsSetup))
      .finally(() => setCheckingStatus(false));
  }, []);

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleToggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileDrawerOpen((prev) => !prev);
    }
  };

  const handleSelectTab = (next: AdminTab) => {
    setTab(next);
    setMobileDrawerOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = needsSetup
        ? await api.setupAdmin(password)
        : await api.loginAdmin(password);
      onAdminTokenChange(res.token);
      setPassword('');
      setNeedsSetup(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to authenticate.');
    }
  };

  const openNewProductForm = () => {
    setEditingId(null);
    setPName('');
    setPCategoryId(overview?.categories[0]?.id || '');
    setPDesc('');
    setPBenefits('Fresh quality checked\nResponsibly sourced');
    setPPrice('');
    setPOriginalPrice('');
    setPStock('40');
    setPUnitLabel('500 g');
    setPImageUrl(overview?.categories[0]?.imageUrl || '');
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    setEditingId(p.id);
    setPName(p.name);
    setPCategoryId(p.categoryId);
    setPDesc(p.description);
    setPBenefits(p.benefits.join('\n'));
    setPPrice(String(p.price));
    setPOriginalPrice(String(p.originalPrice));
    setPStock(String(p.stock));
    setPUnitLabel(p.variants[0]?.label || '500 g');
    setPImageUrl(p.imageUrl);
    setShowProductForm(true);
  };

  const handleImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
      notify('Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 1_500_000) {
      notify('Image must be under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const payload = {
      name: pName,
      categoryId: pCategoryId,
      description: pDesc,
      benefits: pBenefits
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      price: Number(pPrice),
      originalPrice: Number(pOriginalPrice || pPrice),
      stock: Number(pStock),
      unitLabel: pUnitLabel,
      imageUrl: pImageUrl,
    };
    try {
      if (editingId) {
        await api.updateProduct(adminToken, editingId, payload);
        notify('Product updated.');
      } else {
        await api.createProduct(adminToken, payload);
        notify('New product added.');
      }
      setShowProductForm(false);
      await loadOverview(adminToken);
      onCatalogMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const handleQuickRestock = async (p: Product) => {
    if (!adminToken) return;
    setRestockingId(p.id);
    try {
      const nextStock = p.stock + 25;
      await api.updateProduct(adminToken, p.id, { stock: nextStock });
      await loadOverview(adminToken);
      onCatalogMutated();
      notify(`Restocked ${p.name} (+25 → ${nextStock} units).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to restock item.');
    } finally {
      setRestockingId(null);
    }
  };

  const handleToggleProduct = async (p: Product) => {
    if (!adminToken) return;
    try {
      await api.updateProduct(adminToken, p.id, { isActive: !p.isActive });
      await loadOverview(adminToken);
      onCatalogMutated();
      notify(`${p.name} ${p.isActive ? 'disabled' : 'enabled'}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update product.');
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!adminToken) return;
    if (!window.confirm(`Delete "${p.name}" from the catalog? This cannot be undone.`)) return;
    try {
      await api.deleteProduct(adminToken, p.id);
      await loadOverview(adminToken);
      onCatalogMutated();
      notify(`Deleted ${p.name}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!adminToken) return;
    try {
      await api.updateOrderStatus(adminToken, orderId, status);
      await loadOverview(adminToken);
      notify(`Order updated to ${status} · WhatsApp notification logged.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  const handleRefreshOverview = async () => {
    if (!adminToken) return;
    await loadOverview(adminToken);
    notify('Dashboard refreshed with latest store data.');
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await api.createCategory(adminToken, {
        name: cName,
        description: cDesc,
        shelfColor: cColor,
      });
      setCName('');
      setCDesc('');
      await loadOverview(adminToken);
      onCatalogMutated();
      notify('Category added to supermarket aisles.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add category.');
    }
  };

  const handleDownloadCsv = async () => {
    if (!adminToken) return;
    try {
      await api.downloadSalesCsv(adminToken);
      notify('Excel-compatible CSV report downloaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  // Global search filtering
  const q = searchQuery.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const list = overview?.products || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q),
    );
  }, [overview?.products, q]);

  const filteredOrders = useMemo(() => {
    const list = overview?.orders || [];
    if (!q) return list;
    return list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.orderStatus.toLowerCase().includes(q),
    );
  }, [overview?.orders, q]);

  const filteredCustomers = useMemo(() => {
    const list = overview?.customers || [];
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [overview?.customers, q]);

  const filteredCategories = useMemo(() => {
    const list = overview?.categories || [];
    if (!q) return list;
    return list.filter(
      (c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q),
    );
  }, [overview?.categories, q]);

  const filteredLogs = useMemo(() => {
    const list = overview?.whatsappLogs || [];
    if (!q) return list;
    return list.filter(
      (l) =>
        l.orderNumber.toLowerCase().includes(q) ||
        l.messageBody.toLowerCase().includes(q) ||
        l.recipientRole.toLowerCase().includes(q),
    );
  }, [overview?.whatsappLogs, q]);

  const pendingOrdersCount = useMemo(
    () => (overview?.orders || []).filter((o) => o.orderStatus === 'Placed').length,
    [overview?.orders],
  );

  const lowStockCount = overview?.salesReport.totals.lowStockCount ?? 0;
  const totalAlerts = pendingOrdersCount + lowStockCount;

  const weeklyTrendLabel = useMemo(() => {
    const weekly = overview?.salesReport.weekly || [];
    if (weekly.length < 2) return 'Active week';
    const curr = weekly[weekly.length - 1]?.revenue ?? 0;
    const prev = weekly[weekly.length - 2]?.revenue ?? 0;
    if (prev <= 0) return curr > 0 ? 'New growth' : 'No prior wk';
    const pct = Math.round(((curr - prev) / prev) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}% vs last wk`;
  }, [overview?.salesReport.weekly]);

  // ---- Auth Gate ----
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#013230] px-6 py-16 text-[#F3EBDD]">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            onClick={onBackToStore}
            className="mb-8 inline-flex items-center gap-2 text-sm text-[#F3EBDD]/80 hover:text-[#FF6A1F]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </button>

          <div className="rounded-2xl border border-[#F3EBDD]/15 bg-[#05423F] p-8 shadow-xl">
            <p className="font-mono text-xs uppercase tracking-wider text-[#FF6A1F]">
              Owner Console
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold">
              {needsSetup ? 'Claim Owner Access' : 'Admin Sign In'}
            </h1>
            <p className="mt-2 text-sm text-[#F3EBDD]/80">
              {checkingStatus
                ? 'Checking server access status...'
                : needsSetup
                  ? 'First-time setup: choose an owner password (minimum 8 characters) to lock this dashboard.'
                  : 'Enter your owner password to manage inventory, pricing, orders, and sales reports.'}
            </p>

            <form onSubmit={handleAuth} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#F3EBDD]/90">
                  {needsSetup ? 'Create Owner Password' : 'Owner Password'}
                </label>
                <input
                  required
                  type="password"
                  minLength={needsSetup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#F3EBDD]/25 bg-[#012422] px-3.5 text-sm text-[#F3EBDD] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                  placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
                />
              </div>

              {authError && <p className="text-xs font-medium text-[#FF6A1F]">{authError}</p>}

              <button
                type="submit"
                disabled={checkingStatus}
                className="h-11 w-full rounded-lg bg-[#FF6A1F] text-sm font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711]"
              >
                {needsSetup ? 'Set Password & Open Dashboard' : 'Sign In to Dashboard'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const chartData = overview?.salesReport[period] || [];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#013230] text-[#F3EBDD]">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3.5">
        <p className="mb-2 px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F3EBDD]/45">
          Store Operations
        </p>
        <nav aria-label="Owner console navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge =
              item.id === 'orders' && pendingOrdersCount > 0
                ? pendingOrdersCount
                : item.id === 'products' && lowStockCount > 0
                  ? lowStockCount
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex h-11 w-full items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#FF6A1F] text-[#F3EBDD] shadow-sm'
                    : 'text-[#F3EBDD]/82 hover:bg-[#05423F] hover:text-[#F3EBDD]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#F3EBDD]' : 'text-[#FF6A1F]'}`}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {badge > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#013230] text-[#F3EBDD]'
                        : 'bg-[#FF6A1F]/20 text-[#FF6A1F]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Pinned Bottom Controls */}
      <div className="shrink-0 space-y-1.5 border-t border-[#F3EBDD]/12 p-3.5">
        <button
          type="button"
          onClick={onBackToStore}
          className="flex h-10 w-full items-center gap-3 whitespace-nowrap rounded-xl bg-[#05423F] px-3.5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#012422]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 text-[#FF6A1F]" />
          <span>Back to 3D Store</span>
        </button>
        <button
          type="button"
          onClick={() => onAdminTokenChange(null)}
          className="flex h-10 w-full items-center gap-3 whitespace-nowrap rounded-xl border border-[#F3EBDD]/18 px-3.5 text-xs font-semibold text-[#F3EBDD]/85 transition-colors hover:bg-[#012422] hover:text-[#F3EBDD]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#F3EBDD] text-[#013230]">
      {/* Mobile/Tablet Slide-Over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-[60] bg-[#012422]/60 backdrop-blur-[1px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Owner navigation menu"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="fixed inset-y-0 left-0 z-[60] flex h-screen w-72 max-w-[85vw] flex-col bg-[#013230] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#F3EBDD]/12 px-5 text-[#F3EBDD]">
              <span className="font-display text-lg font-bold">GoldenHive Owner</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#F3EBDD]/80 hover:bg-[#05423F]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{sidebarContent}</div>
          </aside>
        </div>
      )}

      {/* 1. Sticky Top Navbar */}
      <header className="no-print sticky top-0 z-50 border-b border-[#F3EBDD]/12 bg-[#013230] text-[#F3EBDD]">
        <div className="flex h-16 items-center justify-between gap-3 px-3.5 sm:gap-4 sm:px-6">
          {/* Left: Hamburger (ALWAYS visible on ALL devices) + GoldenHive Owner Logo */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Toggle sidebar menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#05423F] text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('sales')}
              className="whitespace-nowrap font-display text-lg font-bold tracking-tight text-[#F3EBDD] sm:text-xl"
            >
              GoldenHive Owner
            </button>
          </div>

          {/* Center: Compact Global Search Bar */}
          <div className="relative hidden min-w-0 flex-1 md:block md:max-w-md lg:max-w-lg">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F3EBDD]/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search orders, products, customers..."
              aria-label="Search orders, products, customers"
              className="h-9 w-full rounded-xl border border-[#F3EBDD]/16 bg-[#05423F] pl-9 pr-8 text-xs text-[#F3EBDD] placeholder:text-[#F3EBDD]/50 focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#F3EBDD]/60 hover:text-[#F3EBDD]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right: Export CSV, PDF Report, Notification Bell, View Storefront, Sign Out */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#05423F] px-3 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] xl:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Excel CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#05423F] px-3 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] xl:inline-flex"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>PDF Report</span>
            </button>

            {/* Live Notification Bell Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`Notifications (${totalAlerts})`}
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#05423F] text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
              >
                <Bell className="h-4 w-4" />
                {totalAlerts > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#FF6A1F] px-1 font-mono text-[9px] font-bold text-[#F3EBDD] ring-2 ring-[#013230] tabular-nums">
                    {totalAlerts > 99 ? '99+' : totalAlerts}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-2xl border border-[#013230]/15 bg-[#FAF6EE] p-3 text-[#013230] shadow-2xl">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#013230]/60">
                    Store Alerts
                  </p>
                  <div className="mt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleSelectTab('orders')}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F3EBDD] px-3 py-2.5 text-left text-xs transition-colors hover:bg-[#EAE0CE]"
                    >
                      <span className="font-semibold">Pending Orders</span>
                      <span className="rounded-md bg-[#FF6A1F] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F3EBDD]">
                        {pendingOrdersCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('products')}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F3EBDD] px-3 py-2.5 text-left text-xs transition-colors hover:bg-[#EAE0CE]"
                    >
                      <span className="font-semibold">Low Stock SKUs</span>
                      <span className="rounded-md bg-[#013230] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F3EBDD]">
                        {lowStockCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onBackToStore}
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F3EBDD]/25 px-3 text-xs font-semibold text-[#F3EBDD] transition-colors hover:border-[#FF6A1F] hover:text-[#FF6A1F] sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </button>
            <button
              type="button"
              onClick={() => onAdminTokenChange(null)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#FF6A1F] px-3 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#E25711]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Global Search Row */}
        <div className="border-t border-[#F3EBDD]/10 px-3.5 py-2 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F3EBDD]/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search orders, products, customers..."
              aria-label="Search orders, products, customers"
              className="h-9 w-full rounded-lg border border-[#F3EBDD]/16 bg-[#05423F] pl-9 pr-8 text-xs text-[#F3EBDD] placeholder:text-[#F3EBDD]/50 focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#F3EBDD]/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Flex Shell: Full-Height Collapsible Sidebar (Desktop) + Content Area */}
      <div className="flex min-h-[calc(100vh-4rem)] w-full">
        <aside
          className={`no-print sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 overflow-hidden border-r border-[#F3EBDD]/10 transition-all duration-200 lg:block ${
            desktopSidebarOpen ? 'w-64' : 'w-0 border-r-0'
          }`}
        >
          <div className="h-full w-64">{sidebarContent}</div>
        </aside>

        <main className="min-w-0 flex-1 overflow-x-clip px-4 py-6 sm:px-6 lg:px-8">
          <div className="w-full space-y-6">
            {/* Content Header with Back to Overview + Refresh + Mobile/Tablet Export Strip */}
            <div className="no-print flex flex-wrap items-end justify-between gap-3">
              <div>
                {tab !== 'sales' && (
                  <button
                    type="button"
                    onClick={() => handleSelectTab('sales')}
                    className="mb-2 inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Overview</span>
                  </button>
                )}
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#013230] sm:text-3xl">
                  {NAV_ITEMS.find((n) => n.id === tab)?.label || 'Dashboard Overview'}
                </h1>
                <p className="mt-0.5 text-xs text-[#013230]/65">
                  {tab === 'sales'
                    ? 'Live store metrics, animated revenue trends, and instant actions.'
                    : tab === 'products'
                      ? `${filteredProducts.length} catalog SKUs managed across ${overview?.categories.length ?? 0} aisles.`
                      : tab === 'orders'
                        ? `${filteredOrders.length} orders synced with WhatsApp status alerts.`
                        : tab === 'categories'
                          ? `${filteredCategories.length} supermarket aisles configured.`
                          : tab === 'customers'
                            ? `${filteredCustomers.length} registered & checkout shoppers.`
                            : `${filteredLogs.length} automated WhatsApp dispatch records.`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshOverview}
                  disabled={loadingData}
                  title="Refresh latest data"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] transition-colors hover:bg-[#EAE0CE] disabled:opacity-55"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-[#013230] ${loadingData ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] hover:bg-[#EAE0CE] xl:hidden"
                >
                  <Download className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] hover:bg-[#EAE0CE] xl:hidden"
                >
                  <Printer className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {toast && (
              <div
                role="status"
                className="no-print flex items-center gap-2 rounded-xl bg-[#013230] px-4 py-3 text-xs font-medium text-[#F3EBDD] shadow-md"
              >
                <Check className="h-4 w-4 shrink-0 text-[#FF6A1F]" />
                <span>{toast}</span>
              </div>
            )}

            {/* Quick Search Jump Hint on Overview */}
            {tab === 'sales' && q && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FF6A1F]/35 bg-[#FAF6EE] px-4 py-2.5 text-xs">
                <span className="font-semibold text-[#013230]">
                  Search matches for &ldquo;{searchQuery}&rdquo;:
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectTab('products')}
                  className="rounded-md bg-[#013230] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
                >
                  {filteredProducts.length} products
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('orders')}
                  className="rounded-md bg-[#013230] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
                >
                  {filteredOrders.length} orders
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('customers')}
                  className="rounded-md bg-[#013230] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
                >
                  {filteredCustomers.length} customers
                </button>
              </div>
            )}

            {loadingData && !overview ? (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#EAE0CE]" />
                ))}
              </div>
            ) : !overview ? (
              <p className="py-12 text-center text-sm text-[#013230]/70">
                Unable to load store overview.
              </p>
            ) : (
              <>
                {/* OVERVIEW: Animated KPI Cards + Recharts Sales Graph + 2-Col Snapshots */}
                {tab === 'sales' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-5">
                      <AnimatedKpiCard
                        label="Total Revenue"
                        targetValue={overview.salesReport.totals.revenue}
                        formatter={formatINR}
                        icon={<IndianRupee className="h-4 w-4" />}
                        iconTone="teal"
                        trendLabel={weeklyTrendLabel}
                        trendTone="teal"
                        delayMs={0}
                      />
                      <AnimatedKpiCard
                        label="Valid Orders"
                        targetValue={overview.salesReport.totals.orders}
                        icon={<ShoppingBag className="h-4 w-4" />}
                        iconTone="orange"
                        trendLabel={
                          pendingOrdersCount > 0
                            ? `${pendingOrdersCount} pending`
                            : 'All caught up'
                        }
                        trendTone={pendingOrdersCount > 0 ? 'orange' : 'teal'}
                        delayMs={60}
                        onClick={() => handleSelectTab('orders')}
                      />
                      <AnimatedKpiCard
                        label="Avg. Order Value"
                        targetValue={overview.salesReport.totals.averageOrderValue}
                        formatter={formatINR}
                        icon={<TrendingUp className="h-4 w-4" />}
                        iconTone="teal"
                        trendLabel="Per checkout"
                        trendTone="muted"
                        delayMs={120}
                      />
                      <AnimatedKpiCard
                        label="Customers"
                        targetValue={overview.salesReport.totals.customers}
                        icon={<Users className="h-4 w-4" />}
                        iconTone="teal"
                        trendLabel="Active base"
                        trendTone="teal"
                        delayMs={180}
                        onClick={() => handleSelectTab('customers')}
                      />
                      <AnimatedKpiCard
                        label="Low Stock SKUs"
                        targetValue={overview.salesReport.totals.lowStockCount}
                        icon={<AlertTriangle className="h-4 w-4" />}
                        iconTone={lowStockCount > 0 ? 'orange' : 'teal'}
                        trendLabel={lowStockCount > 0 ? 'Action needed' : 'Healthy stock'}
                        trendTone={lowStockCount > 0 ? 'orange' : 'teal'}
                        delayMs={240}
                        onClick={() => handleSelectTab('products')}
                      />
                    </div>

                    <SalesPerformanceChart
                      period={period}
                      onPeriodChange={setPeriod}
                      data={chartData}
                    />

                    <OverviewSnapshots
                      overview={overview}
                      onNavigateTab={handleSelectTab}
                      onUpdateOrderStatus={handleOrderStatus}
                      onQuickRestock={handleQuickRestock}
                      restockingId={restockingId}
                    />
                  </div>
                )}

                {/* TAB: Products & Stock */}
                {tab === 'products' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs text-[#013230]/65">
                        Showing {filteredProducts.length} of {overview.products.length} products
                      </span>
                      <button
                        type="button"
                        onClick={openNewProductForm}
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#013230] px-4 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F]"
                      >
                        <Plus className="h-4 w-4" />
                        Add Product
                      </button>
                    </div>

                    {showProductForm && (
                      <form
                        onSubmit={handleSaveProduct}
                        className="grid grid-cols-1 gap-4 rounded-2xl border border-[#013230]/15 bg-[#FAF6EE] p-6 md:grid-cols-2"
                      >
                        <h3 className="font-display text-xl font-bold md:col-span-2">
                          {editingId ? 'Edit Product' : 'Add New Product'}
                        </h3>
                        <div>
                          <label className="block text-xs font-semibold">Product Name</label>
                          <input
                            required
                            value={pName}
                            onChange={(e) => setPName(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold">Category</label>
                          <select
                            value={pCategoryId}
                            onChange={(e) => setPCategoryId(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          >
                            {overview.categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold">Price (₹)</label>
                            <input
                              required
                              type="number"
                              min={1}
                              value={pPrice}
                              onChange={(e) => setPPrice(e.target.value)}
                              className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-2.5 text-sm font-mono focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold">MRP (₹)</label>
                            <input
                              type="number"
                              min={1}
                              value={pOriginalPrice}
                              onChange={(e) => setPOriginalPrice(e.target.value)}
                              className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-2.5 text-sm font-mono focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold">Stock</label>
                            <input
                              required
                              type="number"
                              min={0}
                              value={pStock}
                              onChange={(e) => setPStock(e.target.value)}
                              className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-2.5 text-sm font-mono focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold">
                            Default Size / Weight
                          </label>
                          <input
                            value={pUnitLabel}
                            onChange={(e) => setPUnitLabel(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold">Description</label>
                          <textarea
                            rows={2}
                            value={pDesc}
                            onChange={(e) => setPDesc(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold">
                            Benefits (one per line)
                          </label>
                          <textarea
                            rows={2}
                            value={pBenefits}
                            onChange={(e) => setPBenefits(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold">
                            Image URL or Upload (PNG/JPG/WebP)
                          </label>
                          <input
                            value={pImageUrl}
                            onChange={(e) => setPImageUrl(e.target.value)}
                            placeholder="https://... or upload below"
                            className="mt-1 h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 text-xs focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                          />
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageUpload}
                            className="mt-2 block text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-2 md:col-span-2">
                          <button
                            type="button"
                            onClick={() => setShowProductForm(false)}
                            className="h-10 rounded-lg border border-[#013230]/20 px-4 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="h-10 rounded-lg bg-[#FF6A1F] px-5 text-xs font-semibold text-[#F3EBDD] hover:bg-[#E25711]"
                          >
                            Save Product
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="overflow-x-auto rounded-2xl border border-[#013230]/12 bg-[#FAF6EE]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#013230]/12 bg-[#EAE0CE]/70 text-[#013230]">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Product</th>
                            <th className="px-4 py-3 font-semibold">Category</th>
                            <th className="px-4 py-3 font-semibold">Price / MRP</th>
                            <th className="px-4 py-3 font-semibold">Stock</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 text-right font-semibold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#013230]/10">
                          {filteredProducts.map((p) => (
                            <tr key={p.id} className="hover:bg-[#F3EBDD]/60">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <MarketImage
                                    src={p.imageUrl}
                                    alt={p.name}
                                    title={p.name}
                                    className="h-10 w-10 shrink-0 rounded-lg"
                                  />
                                  <div>
                                    <p className="font-semibold text-[#013230]">{p.name}</p>
                                    <p className="font-mono text-[11px] text-[#013230]/60">
                                      {p.sku}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-[#013230]/80">{p.categoryName}</td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                {formatINR(p.price)}
                                {p.discountPercent > 0 && (
                                  <span className="ml-1.5 font-semibold text-[#FF6A1F]">
                                    −{p.discountPercent}%
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <span
                                  className={
                                    p.stock <= 20 ? 'font-bold text-[#E25711]' : 'text-[#013230]'
                                  }
                                >
                                  {p.stock} {p.stock <= 20 ? '(Low)' : ''}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => handleToggleProduct(p)}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                    p.isActive
                                      ? 'bg-[#013230] text-[#F3EBDD]'
                                      : 'bg-[#EAE0CE] text-[#013230]/55'
                                  }`}
                                >
                                  {p.isActive ? 'Active' : 'Disabled'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditProductForm(p)}
                                    aria-label={`Edit ${p.name}`}
                                    className="rounded-lg p-1.5 hover:bg-[#013230]/10"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p)}
                                    aria-label={`Delete ${p.name}`}
                                    className="rounded-lg p-1.5 text-[#E25711] hover:bg-[#FF6A1F]/15"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB: Orders */}
                {tab === 'orders' && (() => {
                  const visibleOrders =
                    orderStatusFilter === 'All'
                      ? filteredOrders
                      : filteredOrders.filter((o) => o.orderStatus === orderStatusFilter);
                  return (
                  <div className="space-y-3">
                    {/* Quick Status Filter Pills */}
                    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                      {(['All', ...ORDER_STATUSES] as const).map((status) => {
                        const count =
                          status === 'All'
                            ? filteredOrders.length
                            : filteredOrders.filter((o) => o.orderStatus === status).length;
                        const active = orderStatusFilter === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setOrderStatusFilter(status)}
                            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#013230] text-[#F3EBDD]'
                                : 'border border-[#013230]/12 bg-[#FAF6EE] text-[#013230]/80 hover:bg-[#EAE0CE]'
                            }`}
                          >
                            <span>{status}</span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                                active
                                  ? 'bg-[#FF6A1F] text-[#FAF6EE]'
                                  : 'bg-[#013230]/8 text-[#013230]/65'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {visibleOrders.length === 0 ? (
                      <p className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] py-12 text-center text-xs text-[#013230]/65">
                        No matching orders found{orderStatusFilter !== 'All' ? ` in "${orderStatusFilter}"` : ''}.
                      </p>
                    ) : (
                      visibleOrders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#013230]/10 pb-3">
                            <div>
                              <p className="font-mono text-sm font-bold text-[#013230]">
                                {order.orderNumber}
                              </p>
                              <p className="mt-0.5 text-[#013230]/75">
                                {order.customerName} · {order.customerPhone} · {order.customerEmail}
                              </p>
                              <p className="mt-0.5 text-[#013230]/65">{order.shippingAddress}</p>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                              <span className="font-mono text-base font-bold tabular-nums">
                                {formatINR(order.totalAmount)}
                              </span>
                              <select
                                aria-label={`Status for ${order.orderNumber}`}
                                value={order.orderStatus}
                                onChange={(e) =>
                                  handleOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className="h-9 rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-2.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-[#013230]/80">
                              {order.items
                                .map((i) => `${i.productName} (${i.variantLabel}) × ${i.quantity}`)
                                .join(' · ')}{' '}
                              — {order.paymentMethod} ({order.paymentStatus})
                            </p>
                            {(() => {
                              const waText = buildOrderStatusMessage(order);
                              const waUrl = buildWhatsAppUrl(order.customerPhone, waText);
                              const waAppUrl = buildWhatsAppDesktopUrl(order.customerPhone, waText);
                              const isCopied = copiedWaId === `order-${order.id}`;
                              return waUrl ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => copyWhatsAppMessage(`order-${order.id}`, waText)}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#013230]/20 bg-white px-2.5 text-[11px] font-semibold text-[#013230] transition-colors hover:bg-[#013230]/5"
                                    title="Copy order details without reloading WhatsApp"
                                  >
                                    {isCopied ? (
                                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                                  </button>
                                  <a
                                    href={waAppUrl}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#16A34A]/35 bg-[#16A34A]/10 px-2.5 text-[11px] font-semibold text-[#15803D] transition-colors hover:bg-[#16A34A]/20"
                                    title="Open directly in WhatsApp Desktop app (no browser tab)"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>App</span>
                                  </a>
                                  <a
                                    href={waUrl}
                                    target="goldenhive_whatsapp"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      openWhatsAppTab(waUrl);
                                    }}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#15803D]"
                                    title="Reuses one single WhatsApp Web tab"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>WhatsApp Customer</span>
                                  </a>
                                </div>
                              ) : null;
                            })()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  );
                })()}

                {/* TAB: Categories */}
                {tab === 'categories' && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
                      {filteredCategories.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-start gap-3 rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-4"
                        >
                          <span
                            className="mt-1 h-4 w-4 shrink-0 rounded-sm bg-[#FF6A1F]"
                            style={{ backgroundColor: cat.shelfColor }}
                          />
                          <div>
                            <p className="font-mono text-[11px] text-[#013230]/60">
                              Aisle {cat.aisleNumber}
                            </p>
                            <p className="font-display text-base font-bold">{cat.name}</p>
                            <p className="mt-1 text-xs text-[#013230]/75">{cat.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddCategory}
                      className="space-y-3 self-start rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 lg:col-span-4"
                    >
                      <h3 className="font-display text-lg font-bold">Add Category Aisle</h3>
                      <input
                        required
                        placeholder="Category name"
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                      />
                      <textarea
                        rows={2}
                        placeholder="Short aisle description"
                        value={cDesc}
                        onChange={(e) => setCDesc(e.target.value)}
                        className="w-full rounded-lg border border-[#013230]/18 bg-[#F3EBDD] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                      />
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-medium">Aisle Color</label>
                        <input
                          type="color"
                          value={cColor}
                          onChange={(e) => setCColor(e.target.value)}
                          className="h-8 w-12 rounded border border-[#013230]/20"
                        />
                      </div>
                      <button
                        type="submit"
                        className="h-10 w-full rounded-lg bg-[#013230] text-xs font-semibold text-[#F3EBDD] hover:bg-[#FF6A1F]"
                      >
                        Create Category
                      </button>
                    </form>
                  </div>
                )}

                {/* TAB: Customers */}
                {tab === 'customers' && (
                  <div className="overflow-x-auto rounded-2xl border border-[#013230]/12 bg-[#FAF6EE]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#013230]/12 bg-[#EAE0CE]/70">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Customer</th>
                          <th className="px-4 py-3 font-semibold">Contact</th>
                          <th className="px-4 py-3 font-semibold">Orders</th>
                          <th className="px-4 py-3 font-semibold">Total Spent</th>
                          <th className="px-4 py-3 font-semibold">Last Order</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#013230]/10">
                        {filteredCustomers.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-4 py-10 text-center text-xs text-[#013230]/60"
                            >
                              No matching customers found.
                            </td>
                          </tr>
                        ) : (
                          filteredCustomers.map((c) => (
                            <tr key={c.email} className="hover:bg-[#F3EBDD]/60">
                              <td className="px-4 py-3 font-semibold">{c.name}</td>
                              <td className="px-4 py-3 text-[#013230]/75">
                                {c.email} · {c.phone}
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">{c.totalOrders}</td>
                              <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                                {formatINR(c.totalSpent)}
                              </td>
                              <td className="px-4 py-3 font-mono text-[#013230]/65">
                                {c.lastOrderDate ? c.lastOrderDate.slice(0, 10) : '—'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* TAB: WhatsApp Dispatch Log */}
                {tab === 'whatsapp' && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#013230]/75">
                      Free one-tap <strong>WhatsApp</strong> buttons open a pre-filled chat directly
                      in WhatsApp with zero API fees. Optionally configure{' '}
                      <code>WHATSAPP_ACCESS_TOKEN</code> and <code>WHATSAPP_PHONE_NUMBER_ID</code>{' '}
                      for automated Meta Cloud API delivery.
                    </p>
                    {filteredLogs.length === 0 ? (
                      <p className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] py-12 text-center text-xs text-[#013230]/65">
                        No matching WhatsApp alerts found.
                      </p>
                    ) : (
                      filteredLogs.map((log) => {
                        const matchedOrder =
                          log.recipientRole === 'customer'
                            ? overview?.orders.find(
                                (o) => o.id === log.orderId || o.orderNumber === log.orderNumber,
                              )
                            : undefined;
                        const displayMessage = matchedOrder
                          ? buildOrderStatusMessage(matchedOrder)
                          : log.messageBody;
                        const waUrl =
                          log.recipientRole === 'customer'
                            ? buildWhatsAppUrl(log.recipientPhone, displayMessage)
                            : '';
                        const waAppUrl =
                          log.recipientRole === 'customer'
                            ? buildWhatsAppDesktopUrl(log.recipientPhone, displayMessage)
                            : '';
                        const isCopied = copiedWaId === `log-${log.id}`;
                        return (
                          <div
                            key={log.id}
                            className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-4 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-semibold">
                                <MessageSquare className="h-3.5 w-3.5 text-[#FF6A1F]" />
                                {log.orderNumber} ·{' '}
                                {log.recipientRole === 'owner' ? 'Owner Alert' : 'Customer Update'}
                              </span>
                              <span className="font-mono text-[11px] text-[#013230]/60">
                                {log.deliveryMode === 'whatsapp_api'
                                  ? 'Sent via API'
                                  : 'Free Manual / Ready'}{' '}
                                · {new Date(log.sentAt).toLocaleString()}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                              <p className="flex-1 whitespace-pre-line text-[#013230]/85">{displayMessage}</p>
                              {waUrl && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => copyWhatsAppMessage(`log-${log.id}`, displayMessage)}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#013230]/20 bg-white px-2.5 text-[11px] font-semibold text-[#013230] transition-colors hover:bg-[#013230]/5"
                                    title="Copy message without reloading WhatsApp"
                                  >
                                    {isCopied ? (
                                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                                  </button>
                                  <a
                                    href={waAppUrl}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#16A34A]/35 bg-[#16A34A]/10 px-2.5 text-[11px] font-semibold text-[#15803D] transition-colors hover:bg-[#16A34A]/20"
                                    title="Open directly in WhatsApp Desktop app (no browser tab)"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>App</span>
                                  </a>
                                  <a
                                    href={waUrl}
                                    target="goldenhive_whatsapp"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      openWhatsAppTab(waUrl);
                                    }}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#15803D]"
                                    title="Reuses one single WhatsApp Web tab"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>Send on WhatsApp</span>
                                  </a>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
