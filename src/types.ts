export type UserRole = 'customer' | 'admin';

export type OrderStatus =
  | 'Placed'
  | 'Packed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'UPI' | 'Google Pay' | 'Card' | 'Net Banking' | 'COD';

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  addresses: Address[];
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  aisleNumber: number;
  description: string;
  imageUrl: string;
  shelfColor: string;
}

export interface ProductVariant {
  label: string;
  price: number;
  originalPrice: number;
  stock: number;
}

export interface Product {
  id: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  benefits: string[];
  imageUrl: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  stock: number;
  variants: ProductVariant[];
  isActive: boolean;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  isActive: boolean;
}

export interface CartItem {
  productId: string;
  name: string;
  imageUrl: string;
  categoryName: string;
  variantLabel: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  maxStock: number;
  isFreebie?: boolean;
}

export interface OrderItem {
  productId: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isFreebie?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  items: OrderItem[];
  subtotal: number;
  couponCode?: string;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'paid' | 'pending_cod' | 'failed';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  orderStatus: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppLog {
  id: string;
  orderId: string;
  orderNumber: string;
  recipientRole: 'owner' | 'customer';
  recipientPhone: string;
  eventType: string;
  messageBody: string;
  deliveryMode: 'whatsapp_api' | 'queued_local_log';
  sentAt: string;
}

export interface SalesReport {
  daily: { label: string; revenue: number; orders: number }[];
  weekly: { label: string; revenue: number; orders: number }[];
  monthly: { label: string; revenue: number; orders: number }[];
  totals: {
    revenue: number;
    orders: number;
    averageOrderValue: number;
    customers: number;
    lowStockCount: number;
  };
}

export interface AdminCustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  addresses: Address[];
}
