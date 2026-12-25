import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, Trash2, X, AlertCircle } from 'lucide-react';
import { api, formatINR } from '../api';
import type { CartItem, Order, PaymentMethod, PublicUser } from '../types';
import {
  DEFAULT_STORE_WHATSAPP,
  buildOrderSummaryMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { MarketImage } from './MarketImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  freeThreshold: number;
  flatCharge: number;
  user: PublicUser | null;
  token: string | null;
  razorpayConfigured: boolean;
  freeDeliveryPass?: boolean;
  preselectedCouponCode?: string | null;
  onConsumePendingCoupon?: () => void;
  onClose: () => void;
  onUpdateQty: (productId: string, variantLabel: string, delta: number, isFreebie?: boolean) => void;
  onRemoveItem: (productId: string, variantLabel: string, isFreebie?: boolean) => void;
  onClearCart: () => void;
  onOrderCreated: (order: Order) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Google Pay', 'Card', 'Net Banking', 'COD'];

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CartDrawer({
  open,
  items,
  freeThreshold,
  flatCharge,
  user,
  token,
  razorpayConfigured,
  freeDeliveryPass = false,
  preselectedCouponCode,
  onConsumePendingCoupon,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description: string;
    discountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponHint, setCouponHint] = useState('');

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(
    user?.addresses[0]
      ? `${user.addresses[0].street}, ${user.addresses[0].city}, ${user.addresses[0].state} ${user.addresses[0].postalCode}`
      : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [ownerWhatsappUrl, setOwnerWhatsappUrl] = useState('');
  const [waAutoSent, setWaAutoSent] = useState<{ customer: boolean; owner: boolean }>({
    customer: false,
    owner: false,
  });

  useEffect(() => {
    if (!open || !preselectedCouponCode) return;
    const code = preselectedCouponCode.trim().toUpperCase();
    setCouponInput(code);
    setCouponError('');
    setStep('cart');

    const currentSubtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (items.length === 0) {
      setAppliedCoupon(null);
      setCouponHint(`${code} saved — add items to apply this offer.`);
      onConsumePendingCoupon?.();
      return;
    }

    setCouponHint('');
    api
      .validateCoupon(code, currentSubtotal)
      .then((result) => {
        setAppliedCoupon(result);
        setCouponError('');
      })
      .catch((err) => {
        setAppliedCoupon(null);
        setCouponError(err instanceof Error ? err.message : 'Unable to apply coupon yet.');
      })
      .finally(() => {
        onConsumePendingCoupon?.();
      });
  }, [open, preselectedCouponCode, items, onConsumePendingCoupon]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discount =
    appliedCoupon && subtotal >= 0 ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const deliveryCharge =
    afterDiscount === 0 || freeDeliveryPass || afterDiscount >= freeThreshold ? 0 : flatCharge;
  const total = afterDiscount + deliveryCharge;
  const remainingForFree = freeDeliveryPass ? 0 : Math.max(0, freeThreshold - afterDiscount);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) {
      setCouponError('Enter a coupon code such as FRESH10, HIVE50, or WELCOME15.');
      return;
    }
    try {
      const result = await api.validateCoupon(couponInput.trim(), subtotal);
      setAppliedCoupon(result);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon code.');
    }
  };

  const handleProceedToCheckout = () => {
    if (user) {
      if (!customerName) setCustomerName(user.name);
      if (!customerEmail) setCustomerEmail(user.email);
      if (!customerPhone) setCustomerPhone(user.phone);
      if (!shippingAddress && user.addresses[0]) {
        const a = user.addresses[0];
        setShippingAddress(`${a.street}, ${a.city}, ${a.state} ${a.postalCode}`);
      }
    }
    setCheckoutError('');
    setStep('checkout');
  };

  const finalizeOrder = async (razorpayProof?: RazorpaySuccessResponse) => {
    const res = await api.createOrder(
      {
        items: items.map((i) => ({
          productId: i.productId,
          variantLabel: i.variantLabel,
          quantity: i.quantity,
          isFreebie: i.isFreebie,
        })),
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        paymentMethod,
        couponCode: appliedCoupon?.code,
        applyFreeDeliveryPass: freeDeliveryPass,
        ...(razorpayProof
          ? {
              razorpayOrderId: razorpayProof.razorpay_order_id,
              razorpayPaymentId: razorpayProof.razorpay_payment_id,
              razorpaySignature: razorpayProof.razorpay_signature,
            }
          : {}),
      },
      token,
    );
    setConfirmedOrder(res.order);
    const customerAuto = res.notifications.customer === 'whatsapp_api';
    const ownerAuto = res.notifications.owner === 'whatsapp_api';
    setWaAutoSent({ customer: customerAuto, owner: ownerAuto });
    setOwnerWhatsappUrl(
      res.notifications.ownerWhatsappUrl ||
        buildWhatsAppUrl(DEFAULT_STORE_WHATSAPP, buildOrderSummaryMessage(res.order)),
    );
    onOrderCreated(res.order);
    onClearCart();
    setAppliedCoupon(null);
    setCouponInput('');
    setStep('done');
  };

  const handlePlaceOrder = async (event: FormEvent) => {
    event.preventDefault();
    setCheckoutError('');
    setSubmitting(true);

    try {
      const isOnline = paymentMethod !== 'COD';
      if (isOnline && razorpayConfigured) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Unable to load Razorpay Checkout. Check your internet connection.');
        }

        const rzpOrder = await api.createRazorpayOrder(
          {
            items: items.map((i) => ({
              productId: i.productId,
              variantLabel: i.variantLabel,
              quantity: i.quantity,
              isFreebie: i.isFreebie,
            })),
            couponCode: appliedCoupon?.code,
            applyFreeDeliveryPass: freeDeliveryPass,
          },
          token,
        );

        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const finish = (err?: Error) => {
            if (settled) return;
            settled = true;
            if (err) reject(err);
            else resolve();
          };

          const RazorpayCtor = window.Razorpay!;
          const instance = new RazorpayCtor({
            key: rzpOrder.keyId,
            amount: rzpOrder.amount,
            currency: rzpOrder.currency,
            name: 'GoldenHive Market',
            description: `Grocery Order (${items.length} ${items.length === 1 ? 'item' : 'items'})`,
            order_id: rzpOrder.orderId,
            prefill: {
              name: customerName,
              email: customerEmail,
              contact: customerPhone,
            },
            notes: {
              paymentMethod,
              address: shippingAddress.slice(0, 200),
            },
            theme: { color: '#013230' },
            handler: async (response: RazorpaySuccessResponse) => {
              try {
                await finalizeOrder(response);
                finish();
              } catch (err) {
                finish(err instanceof Error ? err : new Error('Order could not be saved after payment.'));
              }
            },
            modal: {
              ondismiss: () => finish(new Error('Payment cancelled. Your basket is still saved.')),
            },
          });

          instance.on('payment.failed', (resp) => {
            finish(
              new Error(
                resp?.error?.description || 'Razorpay payment failed. Please try another method.',
              ),
            );
          });

          instance.open();
        });
        return;
      }

      await finalizeOrder();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (step === 'done') setStep('cart');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#012422]/70"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and checkout"
      onClick={handleClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#F3EBDD] text-[#013230] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#013230]/15 px-6 py-4">
          <h2 className="font-display text-xl font-bold text-[#013230]">
            {step === 'cart' ? 'Your Basket' : step === 'checkout' ? 'Checkout' : 'Order Confirmed'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close basket"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#013230]/15 text-[#013230] hover:bg-[#013230]/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'done' && confirmedOrder ? (
            <div className="space-y-5 py-4">
              <div className="flex items-center gap-3 text-[#013230]">
                <CheckCircle2 className="h-9 w-9 shrink-0 text-[#FF6A1F]" />
                <div>
                  <p className="font-mono text-xs font-medium text-[#013230]/70">
                    {confirmedOrder.orderNumber}
                  </p>
                  <h3 className="font-display text-2xl font-bold">Thank you for your order</h3>
                </div>
              </div>

              <div className="rounded-xl border border-[#013230]/15 bg-[#FAF6EE] p-5 text-sm">
                <p className="text-[#013230]/80">
                  Paid via <strong className="text-[#013230]">{confirmedOrder.paymentMethod}</strong>{' '}
                  · Status: <strong className="text-[#013230]">{confirmedOrder.orderStatus}</strong>
                </p>
                <p className="mt-2 font-mono text-lg font-medium text-[#013230] tabular-nums">
                  Total: {formatINR(confirmedOrder.totalAmount)}
                </p>
                {waAutoSent.customer ? (
                  <p className="mt-3 flex items-start gap-2 border-t border-[#013230]/10 pt-3 text-xs font-medium text-[#15803D]">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Your full order confirmation has been sent automatically to your WhatsApp.
                      Track live status anytime in My Orders.
                    </span>
                  </p>
                ) : (
                  <p className="mt-3 border-t border-[#013230]/10 pt-3 text-xs text-[#013230]/75">
                    Tap below to send your order details straight to the store on WhatsApp (free, no
                    extra charges), or track live status anytime in My Orders.
                  </p>
                )}
              </div>

              {ownerWhatsappUrl && !(waAutoSent.customer && waAutoSent.owner) && (
                <a
                  href={ownerWhatsappUrl}
                  target="goldenhive_whatsapp"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{waAutoSent.customer ? 'Also Message Store on WhatsApp' : 'Send Order on WhatsApp'}</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="h-11 w-full rounded-md bg-[#013230] text-sm font-medium text-[#F3EBDD] hover:bg-[#012422]"
              >
                Continue Shopping
              </button>
            </div>
          ) : step === 'cart' ? (
            items.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-display text-xl font-bold text-[#013230]">Your basket is empty</p>
                <p className="mt-2 text-sm text-[#013230]/70">
                  Browse the 3D supermarket aisles or catalog to add fresh items.
                </p>
                {couponHint && (
                  <p className="mx-auto mt-4 max-w-xs rounded-lg bg-[#FAF6EE] px-3 py-2 text-xs font-medium text-[#FF6A1F]">
                    {couponHint}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {freeDeliveryPass ? (
                  <p className="rounded-lg bg-[#013230] px-4 py-2.5 text-xs font-medium text-[#F3EBDD]">
                    Free Delivery Pass active from your Rewards milestone.
                  </p>
                ) : remainingForFree > 0 ? (
                  <p className="rounded-lg bg-[#FAF6EE] px-4 py-2.5 text-xs font-medium text-[#013230]">
                    Add <span className="font-mono text-[#FF6A1F]">{formatINR(remainingForFree)}</span>{' '}
                    more for free delivery.
                  </p>
                ) : (
                  <p className="rounded-lg bg-[#013230] px-4 py-2.5 text-xs font-medium text-[#F3EBDD]">
                    Free delivery unlocked on this basket.
                  </p>
                )}

                <ul className="divide-y divide-[#013230]/12">
                  {items.map((item) => (
                    <li
                      key={`${item.productId}-${item.variantLabel}-${item.isFreebie ? 'free' : 'paid'}`}
                      className="flex gap-4 py-4 first:pt-0"
                    >
                      <MarketImage
                        src={item.imageUrl}
                        alt={item.name}
                        title={item.name}
                        className="h-20 w-20 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="truncate text-sm font-semibold text-[#013230]">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#013230]/65">
                              {item.variantLabel} · {item.categoryName}
                              {item.isFreebie ? ' · Milestone Free Gift' : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem(item.productId, item.variantLabel, item.isFreebie)
                            }
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#013230]/50 hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          {item.isFreebie ? (
                            <span className="rounded-md bg-[#013230] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FF8A4C]">
                              Qty 1 · Free Reward
                            </span>
                          ) : (
                            <div className="inline-flex items-center rounded-md border border-[#013230]/20 bg-[#FAF6EE]">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQty(item.productId, item.variantLabel, -1, item.isFreebie)
                                }
                                aria-label="Decrease quantity"
                                className="flex h-8 w-8 items-center justify-center hover:bg-[#013230]/5"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-xs font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQty(item.productId, item.variantLabel, 1, item.isFreebie)
                                }
                                aria-label="Increase quantity"
                                disabled={item.quantity >= item.maxStock}
                                className="flex h-8 w-8 items-center justify-center hover:bg-[#013230]/5 disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          <p className="font-mono text-sm font-semibold text-[#013230] tabular-nums">
                            {item.isFreebie ? (
                              <span className="text-[#FF6A1F]">FREE · ₹0</span>
                            ) : (
                              formatINR(item.unitPrice * item.quantity)
                            )}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Coupon Section */}
                <div className="border-t border-[#013230]/12 pt-4">
                  <label htmlFor="coupon-code" className="block text-xs font-semibold text-[#013230]">
                    Coupon Code
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="coupon-code"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="FRESH10 or HIVE50"
                      className="h-10 flex-1 rounded-md border border-[#013230]/20 bg-[#FAF6EE] px-3 font-mono text-xs uppercase text-[#013230] placeholder:text-[#013230]/45"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="h-10 shrink-0 rounded-md bg-[#013230] px-4 text-xs font-medium text-[#F3EBDD] hover:bg-[#012422]"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedCoupon && (
                    <p className="mt-2 text-xs font-medium text-[#013230]">
                      Applied {appliedCoupon.code}: −{formatINR(appliedCoupon.discountAmount)}
                    </p>
                  )}
                  {couponHint && !appliedCoupon && !couponError && (
                    <p className="mt-2 text-xs font-medium text-[#FF6A1F]">{couponHint}</p>
                  )}
                  {couponError && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#B91C1C]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {couponError}
                    </p>
                  )}
                </div>
              </div>
            )
          ) : (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {user && user.addresses.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#013230]">Saved Addresses</p>
                  <div className="mt-2 space-y-2">
                    {user.addresses.map((addr) => {
                      const full = `${addr.street}, ${addr.city}, ${addr.state} ${addr.postalCode}`;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setShippingAddress(full);
                            setCustomerPhone(addr.phone);
                            setCustomerName(addr.recipientName);
                          }}
                          className={`w-full rounded-lg border px-3 py-2 text-left text-xs ${
                            shippingAddress === full
                              ? 'border-[#FF6A1F] bg-[#FAF6EE]'
                              : 'border-[#013230]/15 bg-[#FAF6EE]/60'
                          }`}
                        >
                          <span className="font-semibold text-[#013230]">{addr.label}</span>
                          <span className="block text-[#013230]/70">{full}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#013230]">Full Name</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#013230]/20 bg-[#FAF6EE] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#013230]">Email</label>
                  <input
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-[#013230]/20 bg-[#FAF6EE] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#013230]">
                    WhatsApp Mobile
                  </label>
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1 h-10 w-full rounded-md border border-[#013230]/20 bg-[#FAF6EE] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#013230]">
                  Delivery Address
                </label>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="House no., street, landmark, city, postal code"
                  className="mt-1 w-full rounded-md border border-[#013230]/20 bg-[#FAF6EE] px-3 py-2 text-sm"
                />
              </div>

              <fieldset>
                <legend className="text-xs font-semibold text-[#013230]">Payment Method</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`h-10 rounded-md border text-xs font-medium transition-colors ${
                        paymentMethod === method
                          ? 'border-[#013230] bg-[#013230] text-[#F3EBDD]'
                          : 'border-[#013230]/20 bg-[#FAF6EE] text-[#013230]'
                      }`}
                    >
                      {method === 'COD' ? 'Cash on Delivery' : method}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'COD' && (
                  <p className="mt-2 text-[11px] text-[#013230]/65">
                    {razorpayConfigured
                      ? 'Secured via Razorpay server-side signature verification.'
                      : 'Razorpay sandbox mode ready — add keys in Settings → Secrets for live charges.'}
                  </p>
                )}
              </fieldset>

              {checkoutError && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {checkoutError}
                </p>
              )}
            </form>
          )}
        </div>

        {step !== 'done' && items.length > 0 && (
          <div className="border-t border-[#013230]/15 bg-[#FAF6EE] px-6 py-5">
            <dl className="space-y-1.5 text-xs text-[#013230]/80">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums">{formatINR(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#FF6A1F]">
                  <dt>Coupon ({appliedCoupon?.code})</dt>
                  <dd className="font-mono tabular-nums">−{formatINR(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd className="font-mono tabular-nums">
                  {deliveryCharge === 0 ? 'Free' : formatINR(deliveryCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#013230]/15 pt-2 text-sm font-bold text-[#013230]">
                <dt>Total</dt>
                <dd className="font-mono tabular-nums">{formatINR(total)}</dd>
              </div>
            </dl>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={handleProceedToCheckout}
                className="mt-4 h-11 w-full rounded-md bg-[#FF6A1F] text-sm font-semibold text-white transition-colors hover:bg-[#E25711]"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="h-11 rounded-md border border-[#013230]/20 px-4 text-sm font-medium text-[#013230]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="h-11 flex-1 rounded-md bg-[#FF6A1F] text-sm font-semibold text-white transition-colors hover:bg-[#E25711] disabled:opacity-60"
                >
                  {submitting ? 'Placing Order...' : `Pay & Place Order · ${formatINR(total)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
