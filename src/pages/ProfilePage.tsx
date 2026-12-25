import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Crosshair,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import { api, type CatalogResponse } from '../api';
import { ShopShell } from '../components/ShopShell';
import { useCart } from '../context/CartContext';
import type { Order, Product, PublicUser } from '../types';

interface ProfilePageProps {
  catalog: CatalogResponse | null;
  customerUser: PublicUser | null;
  customerToken: string | null;
  onUserUpdate: (user: PublicUser) => void;
  onLogout: () => void;
  onOpenAccount: (tab?: 'orders' | 'addresses' | 'profile' | 'track') => void;
  onOpenCart: () => void;
  onInspectProduct: (product: Product) => void;
}

export function ProfilePage({
  catalog,
  customerUser,
  customerToken,
  onUserUpdate,
  onLogout,
  onOpenAccount,
  onOpenCart,
  onInspectProduct,
}: ProfilePageProps) {
  const navigate = useNavigate();
  const { deliveryLabel, deliveryEta, setDeliveryChoice, favouriteIds } = useCart();

  const activeProducts = useMemo(
    () => (catalog?.products || []).filter((p) => p.isActive),
    [catalog?.products],
  );

  const [ordersCount, setOrdersCount] = useState<number>(0);

  // Profile form state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  // Address form state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [locating, setLocating] = useState(false);
  const [addrNotice, setAddrNotice] = useState('');
  const [addrError, setAddrError] = useState('');

  useEffect(() => {
    if (customerUser) {
      setProfileName(customerUser.name || '');
      setProfilePhone(customerUser.phone || '');
      setAddrRecipient(customerUser.name || '');
      setAddrPhone(customerUser.phone || '');
    }
  }, [customerUser]);

  useEffect(() => {
    if (!customerToken || !customerUser) {
      setOrdersCount(0);
      return;
    }
    api
      .getMyOrders(customerToken)
      .then((res: { orders: Order[] }) => setOrdersCount(res.orders.length))
      .catch(() => setOrdersCount(0));
  }, [customerToken, customerUser]);

  const handleGoBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/catalog');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setSavingProfile(true);
    setProfileNotice('');
    setProfileError('');
    try {
      const res = await api.updateProfile(customerToken, {
        name: profileName.trim(),
        phone: profilePhone.trim(),
      });
      onUserUpdate(res.user);
      setProfileNotice('Profile details updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setAddrError('Location detection is not supported by your browser.');
      return;
    }
    setLocating(true);
    setAddrError('');
    setAddrNotice('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
              latitude,
            )}&lon=${encodeURIComponent(longitude)}`,
            { headers: { Accept: 'application/json' } },
          );
          if (resp.ok) {
            const data = await resp.json();
            const a = data?.address || {};
            const streetParts = [
              a.house_number,
              a.road || a.neighbourhood || a.suburb,
              a.suburb && a.road ? a.suburb : '',
            ].filter(Boolean);
            if (streetParts.length > 0) {
              setAddrStreet(streetParts.join(', '));
            } else if (data?.display_name) {
              setAddrStreet(String(data.display_name).split(',').slice(0, 3).join(', ').trim());
            }
            setAddrCity(a.city || a.town || a.village || a.county || '');
            setAddrState(a.state || '');
            setAddrPostal(a.postcode || '');
            setAddrNotice('Current location filled — please review and save.');
          } else {
            setAddrStreet(`Lat ${latitude.toFixed(5)}, Lng ${longitude.toFixed(5)}`);
            setAddrNotice('GPS coordinates captured. Please complete city, state, and pincode.');
          }
        } catch {
          setAddrStreet(`Lat ${latitude.toFixed(5)}, Lng ${longitude.toFixed(5)}`);
          setAddrNotice('GPS coordinates captured. Please complete city, state, and pincode.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setAddrError('Location permission denied. Enter your address manually below.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setSavingAddr(true);
    setAddrError('');
    setAddrNotice('');
    try {
      const res = await api.addAddress(customerToken, {
        label: addrLabel.trim() || 'Home',
        recipientName: addrRecipient.trim() || customerUser?.name || '',
        phone: addrPhone.trim() || customerUser?.phone || '',
        street: addrStreet.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        postalCode: addrPostal.trim(),
        isDefault: addrDefault,
      });
      onUserUpdate(res.user);
      setDeliveryChoice(addrLabel.trim() || 'Home', deliveryEta);
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPostal('');
      setAddrDefault(false);
      setShowAddrForm(false);
      setAddrNotice('New delivery address saved.');
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!customerToken) return;
    setAddrError('');
    setAddrNotice('');
    try {
      const res = await api.deleteAddress(customerToken, addressId);
      onUserUpdate(res.user);
      setAddrNotice('Address removed.');
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Unable to remove address.');
    }
  };

  const initials = useMemo(() => {
    const name = customerUser?.name?.trim() || '';
    if (!name) return '';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [customerUser?.name]);

  return (
    <ShopShell
      products={activeProducts}
      customerUser={customerUser}
      onOpenCart={onOpenCart}
      onOpenAccount={onOpenAccount}
      onInspectProduct={onInspectProduct}
    >
      <div className="space-y-6">
        <button
          type="button"
          onClick={handleGoBack}
          aria-label="Go back"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-semibold text-[#013230] shadow-xs transition-colors hover:border-[#013230]/35 hover:bg-[#EDE4D3] active:scale-[0.98]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>

        {!customerUser ? (
          <div className="rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] px-6 py-14 text-center sm:px-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#013230] text-[#FF6A1F]">
              <User className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-[#013230] sm:text-3xl">
              Your GoldenHive Profile
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#013230]/70">
              Sign in or create an account to manage your saved delivery addresses, location
              preferences, and orders.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onOpenAccount('profile')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FF6A1F] px-6 text-sm font-semibold text-[#FAF6EE] transition-colors hover:bg-[#E25711]"
              >
                <span>Sign in / Register</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                to="/track"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#013230]/20 bg-[#F3EBDD] px-5 text-sm font-semibold text-[#013230] transition-colors hover:bg-[#EDE4D3]"
              >
                <Truck className="h-4 w-4 text-[#FF6A1F]" />
                <span>Track Order</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Profile Hero Banner */}
            <section className="overflow-hidden rounded-3xl bg-[#013230] p-6 text-[#F3EBDD] shadow-[0_14px_34px_rgba(1,50,48,0.12)] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FF6A1F]/60 bg-[#05423F] font-display text-2xl font-bold text-[#FAF6EE] shadow-md">
                    {initials || <User className="h-7 w-7" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="truncate font-display text-2xl font-bold text-white sm:text-3xl">
                        {customerUser.name}
                      </h1>
                      <span className="rounded-full bg-[#FF6A1F]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF9B66]">
                        {customerUser.role === 'admin' ? 'Admin' : 'Member'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#F3EBDD]/78">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-[#FF6A1F]" />
                        <span>{customerUser.email}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-[#FF6A1F]" />
                        <span>{customerUser.phone || 'Not provided'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#F3EBDD]/25 bg-[#05423F] px-4 text-xs font-semibold text-[#F3EBDD] transition-colors hover:border-[#FF6A1F] hover:text-[#FF8A4C]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#F3EBDD]/12 pt-5">
                <div>
                  <span className="block font-mono text-2xl font-bold text-white tabular-nums">
                    {ordersCount}
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Orders placed</span>
                </div>
                <div>
                  <span className="block font-mono text-2xl font-bold text-white tabular-nums">
                    {customerUser.addresses.length}
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Saved addresses</span>
                </div>
                <div>
                  <span className="block font-mono text-2xl font-bold text-[#FF8A4C] tabular-nums">
                    {favouriteIds.length}
                  </span>
                  <span className="text-[11px] text-[#F3EBDD]/68">Favourites</span>
                </div>
                <div className="ml-auto hidden items-center gap-2 rounded-xl bg-[#05423F] px-3.5 py-2 text-xs sm:inline-flex">
                  <MapPin className="h-3.5 w-3.5 text-[#FF6A1F]" />
                  <span className="text-[#F3EBDD]/75">Active location:</span>
                  <strong className="text-white">{deliveryLabel}</strong>
                </div>
              </div>
            </section>

            {/* Quick Action Buttons — Opens Dedicated Orders & Track Pages */}
            <section
              aria-label="Orders and tracking shortcuts"
              className={`grid grid-cols-1 gap-3.5 ${
                customerUser.role === 'admin' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              }`}
            >
              <Link
                to="/orders"
                className="group flex items-center justify-between gap-4 rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#FF6A1F]/60 hover:shadow-md"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#013230] text-[#FF6A1F]">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#013230]">My Orders</h2>
                    <p className="text-xs text-[#013230]/62">
                      {ordersCount > 0
                        ? `View ${ordersCount} past & active orders`
                        : 'View your order history'}
                    </p>
                  </div>
                </div>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3EBDD] text-[#013230] transition-all group-hover:translate-x-1 group-hover:bg-[#FF6A1F] group-hover:text-white">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>

              <Link
                to="/track"
                className="group flex items-center justify-between gap-4 rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#FF6A1F]/60 hover:shadow-md"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF6A1F] text-white">
                    <Truck className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#013230]">Track Order</h2>
                    <p className="text-xs text-[#013230]/62">Live status &amp; delivery stages</p>
                  </div>
                </div>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3EBDD] text-[#013230] transition-all group-hover:translate-x-1 group-hover:bg-[#FF6A1F] group-hover:text-white">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>

              {customerUser.role === 'admin' && (
                <Link
                  to="/admin"
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-[#013230] bg-[#013230] p-5 text-[#F3EBDD] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#FF6A1F] hover:shadow-md"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#05423F] text-[#FF6A1F]">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">Admin Console</h2>
                      <p className="text-xs text-[#F3EBDD]/70">Manage orders, stock &amp; reports</p>
                    </div>
                  </div>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#05423F] text-[#FF8A4C] transition-all group-hover:translate-x-1 group-hover:bg-[#FF6A1F] group-hover:text-white">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              )}
            </section>

            {/* Main Details Grid: Personal Info + Addresses & Location */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Personal Details */}
              <section className="self-start rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] p-6 lg:col-span-5">
                <div className="flex items-center gap-2.5 border-b border-[#013230]/10 pb-4">
                  <User className="h-4.5 w-4.5 text-[#FF6A1F]" />
                  <h2 className="font-display text-xl font-bold text-[#013230]">
                    Personal Details
                  </h2>
                </div>

                <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#013230]">Full Name</label>
                    <input
                      required
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#013230]/15 bg-[#F3EBDD] px-3.5 text-sm text-[#013230] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#013230]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      disabled
                      value={customerUser.email}
                      className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-[#013230]/10 bg-[#EAE0CE]/70 px-3.5 text-sm text-[#013230]/65"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#013230]">
                      Mobile / WhatsApp Number
                    </label>
                    <input
                      required
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#013230]/15 bg-[#F3EBDD] px-3.5 text-sm text-[#013230] focus-visible:outline-2 focus-visible:outline-[#FF6A1F]"
                    />
                  </div>

                  {profileNotice && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                      <Check className="h-3.5 w-3.5" />
                      <span>{profileNotice}</span>
                    </p>
                  )}
                  {profileError && (
                    <p className="text-xs font-semibold text-[#E25711]">{profileError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="h-10 w-full rounded-xl bg-[#013230] text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] disabled:opacity-55"
                  >
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </section>

              {/* Addresses & Location Details */}
              <section className="rounded-3xl border border-[#013230]/12 bg-[#FAF6EE] p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#013230]/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-4.5 w-4.5 text-[#FF6A1F]" />
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#013230]">
                        Addresses &amp; Location
                      </h2>
                      <p className="text-[11px] text-[#013230]/60">
                        Active delivery location: <strong>{deliveryLabel}</strong> · {deliveryEta}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddrForm((v) => !v);
                      setAddrError('');
                      setAddrNotice('');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FF6A1F] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#E25711]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{showAddrForm ? 'Cancel' : 'Add Address'}</span>
                  </button>
                </div>

                {addrNotice && (
                  <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-[#16A34A]/10 px-3 py-2 text-xs font-semibold text-[#15803D]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{addrNotice}</span>
                  </p>
                )}
                {addrError && (
                  <p className="mt-4 rounded-xl bg-[#FF6A1F]/12 px-3 py-2 text-xs font-semibold text-[#E25711]">
                    {addrError}
                  </p>
                )}

                {showAddrForm && (
                  <form
                    onSubmit={handleAddAddress}
                    className="mt-4 space-y-3 rounded-2xl border border-[#013230]/12 bg-[#F3EBDD] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#013230]">New Delivery Address</p>
                      <button
                        type="button"
                        onClick={handleDetectLocation}
                        disabled={locating}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#013230] px-3 text-[11px] font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] disabled:opacity-60"
                      >
                        {locating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Crosshair className="h-3.5 w-3.5 text-[#FF6A1F]" />
                        )}
                        <span>{locating ? 'Detecting...' : 'Use Current Location'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          Label
                        </label>
                        <select
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-2.5 text-xs text-[#013230]"
                        >
                          <option value="Home">Home</option>
                          <option value="Office">Office</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          Recipient Name
                        </label>
                        <input
                          required
                          value={addrRecipient}
                          onChange={(e) => setAddrRecipient(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          Phone
                        </label>
                        <input
                          required
                          type="tel"
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#013230]">
                        Street, House No. &amp; Landmark
                      </label>
                      <input
                        required
                        value={addrStreet}
                        onChange={(e) => setAddrStreet(e.target.value)}
                        placeholder="e.g. 42, Indiranagar 100 Feet Road, near Metro"
                        className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230]"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          City
                        </label>
                        <input
                          required
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          State
                        </label>
                        <input
                          required
                          value={addrState}
                          onChange={(e) => setAddrState(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs text-[#013230]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#013230]">
                          Pincode
                        </label>
                        <input
                          required
                          value={addrPostal}
                          onChange={(e) => setAddrPostal(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#013230]/15 bg-[#FAF6EE] px-3 text-xs font-mono text-[#013230]"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#013230]/80">
                      <input
                        type="checkbox"
                        checked={addrDefault}
                        onChange={(e) => setAddrDefault(e.target.checked)}
                        className="h-4 w-4 accent-[#FF6A1F]"
                      />
                      <span>Set as default delivery address</span>
                    </label>

                    <button
                      type="submit"
                      disabled={savingAddr}
                      className="h-10 w-full rounded-xl bg-[#013230] text-xs font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] disabled:opacity-55"
                    >
                      {savingAddr ? 'Saving Address...' : 'Save Delivery Address'}
                    </button>
                  </form>
                )}

                <div className="mt-4 space-y-3">
                  {customerUser.addresses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#013230]/20 bg-[#F3EBDD]/60 px-5 py-10 text-center">
                      <MapPin className="mx-auto h-7 w-7 text-[#FF6A1F]/80" />
                      <p className="mt-2 font-display text-base font-bold text-[#013230]">
                        No saved addresses yet
                      </p>
                      <p className="mt-1 text-xs text-[#013230]/62">
                        Add your Home or Office address (or use GPS detection) for faster checkout.
                      </p>
                    </div>
                  ) : (
                    customerUser.addresses.map((addr) => {
                      const isActive = deliveryLabel === addr.label;
                      return (
                        <article
                          key={addr.id}
                          className={`rounded-2xl border p-4 transition-colors ${
                            isActive
                              ? 'border-[#013230] bg-[#013230]/[0.04]'
                              : 'border-[#013230]/12 bg-[#F3EBDD]/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-[#013230] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-[#F3EBDD]">
                                  {addr.label}
                                </span>
                                {addr.isDefault && (
                                  <span className="rounded-md bg-[#FF6A1F]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E25711]">
                                    Default
                                  </span>
                                )}
                                {isActive && (
                                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#15803D]">
                                    <Check className="h-3 w-3" />
                                    Active Location
                                  </span>
                                )}
                              </div>
                              <p className="mt-2 text-sm font-semibold text-[#013230]">
                                {addr.recipientName} ·{' '}
                                <span className="font-mono text-xs font-medium text-[#013230]/75">
                                  {addr.phone}
                                </span>
                              </p>
                              <p className="mt-0.5 text-xs leading-relaxed text-[#013230]/75">
                                {addr.street}, {addr.city}, {addr.state} —{' '}
                                <span className="font-mono font-semibold">{addr.postalCode}</span>
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {!isActive && (
                                <button
                                  type="button"
                                  onClick={() => setDeliveryChoice(addr.label, deliveryEta)}
                                  className="h-8 rounded-lg border border-[#013230]/20 bg-[#FAF6EE] px-2.5 text-[11px] font-semibold text-[#013230] transition-colors hover:border-[#013230] hover:bg-[#013230] hover:text-[#F3EBDD]"
                                >
                                  Deliver here
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(addr.id)}
                                aria-label={`Delete ${addr.label} address`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#E25711] transition-colors hover:bg-[#FF6A1F]/15"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </ShopShell>
  );
}
