import type { Order, OrderStatus } from '../types';

export const DEFAULT_STORE_WHATSAPP = '919876543211';

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return digits.length >= 8 ? digits : '';
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizePhoneForWhatsApp(phone);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDesktopUrl(phone: string, message: string): string {
  const digits = normalizePhoneForWhatsApp(phone);
  if (!digits) return '';
  return `whatsapp://send?phone=${digits}&text=${encodeURIComponent(message)}`;
}

function formatOrderItems(order: Order): string {
  return order.items
    .map((i) => {
      const priceText = i.isFreebie
        ? 'FREE'
        : `₹${Math.round(i.lineTotal).toLocaleString('en-IN')}`;
      return `• ${i.productName} (${i.variantLabel}) × ${i.quantity} — ${priceText}`;
    })
    .join('\n');
}

function formatPaymentLabel(order: Order): string {
  const status =
    order.paymentStatus === 'paid'
      ? 'Paid'
      : order.paymentStatus === 'failed'
        ? 'Payment Failed'
        : 'Cash on Delivery';
  return `${order.paymentMethod} · ${status}`;
}

export function buildOrderSummaryMessage(order: Order): string {
  return [
    `Hello GoldenHive Market!`,
    `Order ID: ${order.orderNumber}`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Address: ${order.shippingAddress}`,
    ``,
    `Items:`,
    formatOrderItems(order),
    ``,
    `Total: ₹${Math.round(order.totalAmount).toLocaleString('en-IN')} (${formatPaymentLabel(order)})`,
    `Please confirm delivery ETA.`,
  ].join('\n');
}

function getStoreBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'http://localhost:5173';
}

export function buildOrderStatusMessage(
  order: Order,
  status: OrderStatus = order.orderStatus,
  baseUrl: string = getStoreBaseUrl(),
): string {
  const statusHint =
    status === 'Packed'
      ? 'Your fresh basket is packed and ready for dispatch.'
      : status === 'Out for Delivery'
        ? 'Your order is on the way to your doorstep!'
        : status === 'Delivered'
          ? 'Your order has been delivered. Enjoy your fresh groceries!'
          : status === 'Cancelled'
            ? 'Your order has been cancelled. Reply here if you need any help.'
            : 'We have received your order and will pack it fresh shortly.';

  const breakdownLines = [
    `Subtotal: ₹${Math.round(order.subtotal).toLocaleString('en-IN')}`,
    ...(order.discountAmount > 0
      ? [
          `Discount${order.couponCode ? ` (${order.couponCode})` : ''}: -₹${Math.round(order.discountAmount).toLocaleString('en-IN')}`,
        ]
      : []),
    `Delivery: ${order.deliveryCharge > 0 ? `₹${Math.round(order.deliveryCharge).toLocaleString('en-IN')}` : 'FREE'}`,
    `*Total: ₹${Math.round(order.totalAmount).toLocaleString('en-IN')}* (${formatPaymentLabel(order)})`,
  ];

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const trackUrl = `${cleanBase}/track?order=${encodeURIComponent(order.orderNumber)}`;
  const shopUrl = `${cleanBase}/catalog`;

  return [
    `Hello ${order.customerName || 'Customer'},`,
    `Here are your *GoldenHive Market* order details:`,
    ``,
    `Order ID: *${order.orderNumber}*`,
    `Status: *${status}*`,
    statusHint,
    ``,
    `Items:`,
    formatOrderItems(order),
    ``,
    ...breakdownLines,
    ``,
    `Deliver to: ${order.shippingAddress}`,
    ``,
    `Track your order: ${trackUrl}`,
    `Continue shopping: ${shopUrl}`,
    ``,
    `Thank you for shopping with GoldenHive Market!`,
  ].join('\n');
}
