import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { api, formatINR } from '../api';
import type { Order, PublicUser } from '../types';

export type AccountTab = 'orders' | 'profile' | 'addresses' | 'track';

type VisibleAccountTab = 'orders' | 'addresses' | 'profile';

interface AccountModalProps {
  open: boolean;
  user: PublicUser | null;
  token: string | null;
  initialTab?: AccountTab;
  onClose: () => void;
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onUserUpdate: (user: PublicUser) => void;
  onLogout: () => void;
}

const ORDER_STATUS_STYLES: Record<string, string> = {
  Placed: 'bg-[#013230]/10 text-[#013230]',
  Packed: 'bg-[#FF6A1F]/12 text-[#C2410C]',
  'Out for Delivery': 'bg-[#2563EB]/12 text-[#1D4ED8]',
  Delivered: 'bg-[#16A34A]/14 text-[#15803D]',
  Cancelled: 'bg-[#DC2626]/12 text-[#B91C1C]',
};

export function AccountModal({
  open,
  user,
  token,
  initialTab = 'orders',
  onClose,
  onAuthSuccess,
  onUserUpdate,
  onLogout,
}: AccountModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [accountTab, setAccountTab] = useState<VisibleAccountTab>('orders');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPostal, setAddrPostal] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (open) {
      setAccountTab(initialTab === 'track' ? 'orders' : initialTab);
      setError('');
      setNotice('');
      setShowPassword(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (user && token && open) {
      setProfileName(user.name);
      setProfilePhone(user.phone);
      api
        .getMyOrders(token)
        .then((res) => setOrders(res.orders))
        .catch(() => setOrders([]));
    }
  }, [user, token, open]);

  if (!open) return null;

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res =
        authMode === 'register'
          ? await api.register({ name, email, phone, password })
          : await api.login({ email, password });
      onAuthSuccess(res.token, res.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res = await api.updateProfile(token, { name: profileName, phone: profilePhone });
      onUserUpdate(res.user);
      setNotice('Profile saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddAddress = async (event: FormEvent) => {
    event.preventDefault();
    if (!token || !user) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res = await api.addAddress(token, {
        label: addrLabel,
        recipientName: user.name,
        phone: user.phone,
        street: addrStreet,
        city: addrCity,
        state: addrState,
        postalCode: addrPostal,
      });
      onUserUpdate(res.user);
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPostal('');
      setNotice('Delivery address saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!token) return;
    try {
      const res = await api.deleteAddress(token, id);
      onUserUpdate(res.user);
      setNotice('Address removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove address.');
    }
  };

  const switchAuthMode = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setError('');
    setNotice('');
  };

  const initials = (user?.name || 'G')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#011F1D]/80 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'Customer account' : authMode === 'register' ? 'Create account' : 'Sign in'}
      onClick={onClose}
    >
      {!user ? (
        <div
          className="relative grid max-h-[92vh] w-full max-w-[860px] overflow-hidden rounded-3xl bg-[#F3EBDD] text-[#013230] shadow-[0_32px_80px_-20px_rgba(1,22,20,0.65)] ring-1 ring-[#F3EBDD]/20 md:grid-cols-[1.02fr_1.1fr]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left Branded Editorial Panel */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-[#013230] p-9 text-[#F3EBDD] md:flex">
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
              style={{
                background: 'radial-gradient(circle, #FF6A1F 0%, transparent 70%)',
              }}
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
              style={{
                background: 'radial-gradient(circle, #1E7A6E 0%, transparent 70%)',
              }}
            />

            <div className="relative z-10 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6A1F] font-display text-lg font-extrabold text-white shadow-lg shadow-[#FF6A1F]/25">
                G
              </span>
              <div>
                <p className="font-display text-lg leading-none font-bold tracking-tight">
                  GoldenHive
                </p>
                <p className="mt-0.5 text-[10px] font-medium tracking-[0.18em] text-[#F3EBDD]/65 uppercase">
                  Market &amp; Pantry
                </p>
              </div>
            </div>

            <div className="relative z-10 my-10 space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3EBDD]/15 bg-[#F3EBDD]/10 px-3 py-1 text-[11px] font-medium text-[#F3EBDD]/90">
                <Sparkles className="h-3.5 w-3.5 text-[#FF8A4C]" />
                {authMode === 'register' ? 'Join the table' : 'Welcome back'}
              </span>
              <h2 className="font-display text-3xl leading-[1.12] font-bold tracking-tight">
                {authMode === 'register'
                  ? 'Fresh harvest, delivered to your kitchen.'
                  : 'Your neighborhood pantry, always stocked.'}
              </h2>
              <p className="max-w-xs text-sm leading-relaxed text-[#F3EBDD]/72">
                {authMode === 'register'
                  ? 'Create an account to save addresses, check out faster, and receive instant order updates.'
                  : 'Sign in to access saved addresses, reorder favorites, and view your full order history.'}
              </p>

              <ul className="space-y-3 pt-2 text-xs text-[#F3EBDD]/85">
                <li className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EBDD]/10 text-[#FF8A4C]">
                    <Leaf className="h-3.5 w-3.5" />
                  </span>
                  <span>Handpicked farm-fresh vegetables &amp; pantry staples</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EBDD]/10 text-[#FF8A4C]">
                    <Truck className="h-3.5 w-3.5" />
                  </span>
                  <span>Free delivery on orders above ₹599</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EBDD]/10 text-[#FF8A4C]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>Secure payments via UPI, Cards &amp; COD</span>
                </li>
              </ul>
            </div>

            <p className="relative z-10 text-[11px] text-[#F3EBDD]/50">
              Quality groceries · Packed fresh daily
            </p>
          </div>

          {/* Right Form Panel */}
          <div className="flex max-h-[92vh] flex-col overflow-y-auto bg-[#F3EBDD] p-6 sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 md:hidden">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#013230] font-display text-sm font-extrabold text-[#FF8A4C]">
                    G
                  </span>
                  <span className="font-display text-sm font-bold text-[#013230]">
                    GoldenHive Market
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#013230]">
                  {authMode === 'register' ? 'Create Account' : 'Sign In'}
                </h2>
                <p className="mt-1 text-xs text-[#013230]/65">
                  {authMode === 'register'
                    ? 'Fill in your details to get started in seconds.'
                    : 'Enter your email and password to continue.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account modal"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#013230]/12 bg-[#FAF6EE] text-[#013230]/70 transition-colors hover:border-[#013230]/25 hover:text-[#013230]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 2-Tab Pill Switcher (Sign In / Register only) */}
            <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[#E7DEC9]/90 p-1">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'Register' },
                ] as const
              ).map((tab) => {
                const active = authMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchAuthMode(tab.id)}
                    className={`h-10 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#013230] text-[#F3EBDD] shadow-xs'
                        : 'text-[#013230]/70 hover:text-[#013230]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#DC2626]/25 bg-[#FEE2E2]/70 px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {authMode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase"
                    >
                      Full Name
                    </label>
                    <div className="relative mt-1.5">
                      <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                      <input
                        id="auth-name"
                        required
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Priya Sharma"
                        className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-3.5 pl-10 text-sm text-[#013230] placeholder:text-[#013230]/35 transition-all outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase"
                    >
                      WhatsApp Mobile
                    </label>
                    <div className="relative mt-1.5">
                      <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                      <input
                        id="auth-phone"
                        required
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-3.5 pl-10 text-sm text-[#013230] placeholder:text-[#013230]/35 transition-all outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase"
                >
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                  <input
                    id="auth-email"
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-3.5 pl-10 text-sm text-[#013230] placeholder:text-[#013230]/35 transition-all outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                  <input
                    id="auth-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authMode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                    className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-11 pl-10 text-sm text-[#013230] placeholder:text-[#013230]/35 transition-all outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#013230]/45 transition-colors hover:bg-[#013230]/5 hover:text-[#013230]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6A1F] text-sm font-semibold text-white shadow-md shadow-[#FF6A1F]/25 transition-all hover:bg-[#E25711] hover:shadow-lg hover:shadow-[#FF6A1F]/30 disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{authMode === 'register' ? 'Creating account…' : 'Signing in…'}</span>
                  </>
                ) : (
                  <>
                    <span>{authMode === 'register' ? 'Create Account' : 'Sign In'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-[#013230]/65">
              {authMode === 'register' ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchAuthMode('login')}
                    className="font-semibold text-[#013230] underline decoration-[#FF6A1F]/60 underline-offset-2 hover:text-[#FF6A1F]"
                  >
                    Sign in
                  </button>
                </>
              ) : (
                <>
                  New to GoldenHive?{' '}
                  <button
                    type="button"
                    onClick={() => switchAuthMode('register')}
                    className="font-semibold text-[#013230] underline decoration-[#FF6A1F]/60 underline-offset-2 hover:text-[#FF6A1F]"
                  >
                    Create an account
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      ) : (
        <div
          className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-[#F3EBDD] text-[#013230] shadow-[0_32px_80px_-20px_rgba(1,22,20,0.65)] ring-1 ring-[#F3EBDD]/20"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Signed-in Deep Teal Header */}
          <div className="relative flex items-center justify-between gap-4 overflow-hidden bg-[#013230] px-6 py-5 text-[#F3EBDD]">
            <div
              className="pointer-events-none absolute -top-16 -right-12 h-44 w-44 rounded-full opacity-35 blur-2xl"
              style={{
                background: 'radial-gradient(circle, #FF6A1F 0%, transparent 70%)',
              }}
            />
            <div className="relative z-10 flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF6A1F] font-display text-base font-bold text-white shadow-md shadow-[#FF6A1F]/25">
                {initials}
              </span>
              <div>
                <h2 className="font-display text-xl leading-tight font-bold">
                  Hello, {user.name}
                </h2>
                <p className="text-xs text-[#F3EBDD]/70">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F3EBDD]/20 bg-[#F3EBDD]/10 text-[#F3EBDD]/85 transition-colors hover:bg-[#F3EBDD]/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {/* 3-Tab Switcher (Orders / Addresses / Profile — no Track tab) */}
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#E7DEC9]/90 p-1">
              {(
                [
                  { id: 'orders', label: 'Orders', icon: Package },
                  { id: 'addresses', label: 'Addresses', icon: MapPin },
                  { id: 'profile', label: 'Profile', icon: User },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = accountTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAccountTab(tab.id);
                      setError('');
                      setNotice('');
                    }}
                    className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#013230] text-[#F3EBDD] shadow-xs'
                        : 'text-[#013230]/70 hover:text-[#013230]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#DC2626]/25 bg-[#FEE2E2]/70 px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {notice && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#16A34A]/25 bg-[#DCFCE7]/75 px-3.5 py-2.5 text-xs font-medium text-[#166534]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {accountTab === 'orders' && (
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] px-6 py-10 text-center">
                    <Package className="mx-auto h-8 w-8 text-[#013230]/35" />
                    <p className="mt-3 text-sm font-semibold text-[#013230]">No orders yet</p>
                    <p className="mt-1 text-xs text-[#013230]/60">
                      Add fresh groceries to your basket to place your first order.
                    </p>
                  </div>
                ) : (
                  orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-4 text-xs transition-colors hover:border-[#013230]/25"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#013230]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            ORDER_STATUS_STYLES[order.orderStatus] ||
                            'bg-[#013230]/10 text-[#013230]'
                          }`}
                        >
                          {order.orderStatus}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[#013230]/65">
                        {order.createdAt.slice(0, 10)} · {order.items.length} item(s) ·{' '}
                        {order.paymentMethod}
                      </p>
                      <p className="mt-2 font-mono text-sm font-bold text-[#013230] tabular-nums">
                        {formatINR(order.totalAmount)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {accountTab === 'addresses' && (
              <div className="space-y-4">
                {user.addresses.length === 0 ? (
                  <p className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] py-6 text-center text-xs text-[#013230]/60">
                    No saved addresses yet. Add one below for faster checkout.
                  </p>
                ) : (
                  user.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-3.5 text-xs"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#013230]/8 text-[#013230]">
                          <MapPin className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="font-semibold text-[#013230]">{addr.label}</p>
                          <p className="mt-0.5 text-[#013230]/70">
                            {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        aria-label="Delete address"
                        className="rounded-lg p-1.5 text-[#013230]/45 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}

                <form
                  onSubmit={handleAddAddress}
                  className="space-y-2.5 rounded-2xl border border-[#013230]/12 bg-[#FAF6EE]/60 p-4"
                >
                  <p className="text-xs font-semibold text-[#013230]">Add Delivery Address</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="Label (Home / Office)"
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      className="h-10 rounded-xl border border-[#013230]/15 bg-white px-3 text-xs outline-none focus:border-[#013230] focus:ring-2 focus:ring-[#013230]/10"
                    />
                    <input
                      required
                      placeholder="Postal Code"
                      value={addrPostal}
                      onChange={(e) => setAddrPostal(e.target.value)}
                      className="h-10 rounded-xl border border-[#013230]/15 bg-white px-3 text-xs outline-none focus:border-[#013230] focus:ring-2 focus:ring-[#013230]/10"
                    />
                  </div>
                  <input
                    required
                    placeholder="Street / Apartment"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#013230]/15 bg-white px-3 text-xs outline-none focus:border-[#013230] focus:ring-2 focus:ring-[#013230]/10"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="City"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      className="h-10 rounded-xl border border-[#013230]/15 bg-white px-3 text-xs outline-none focus:border-[#013230] focus:ring-2 focus:ring-[#013230]/10"
                    />
                    <input
                      required
                      placeholder="State"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      className="h-10 rounded-xl border border-[#013230]/15 bg-white px-3 text-xs outline-none focus:border-[#013230] focus:ring-2 focus:ring-[#013230]/10"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#012422] disabled:opacity-60"
                  >
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {accountTab === 'profile' && (
              <form onSubmit={handleProfileSave} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase">
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                    <input
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-3.5 pl-10 text-sm outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold tracking-wide text-[#013230]/80 uppercase">
                    Mobile Number
                  </label>
                  <div className="relative mt-1.5">
                    <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#013230]/40" />
                    <input
                      required
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#013230]/15 bg-[#FAF6EE] pr-3.5 pl-10 text-sm outline-none focus:border-[#013230] focus:bg-white focus:ring-2 focus:ring-[#013230]/10"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-[#013230] px-5 text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#012422] disabled:opacity-60"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
