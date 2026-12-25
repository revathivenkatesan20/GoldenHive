import type {
  AdminCustomerSummary,
  Category,
  Coupon,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  PublicUser,
  SalesReport,
  WhatsAppLog,
} from './types';

export interface CatalogResponse {
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  delivery: {
    freeThreshold: number;
    flatCharge: number;
  };
  integrations: {
    razorpayConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

export interface AdminOverviewResponse {
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  customers: AdminCustomerSummary[];
  whatsappLogs: WhatsAppLog[];
  salesReport: SalesReport;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getCatalog: () => requestJson<CatalogResponse>('/api/catalog'),

  getProductsByCategory: (params: { categoryId?: string; categorySlug?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    if (params.categorySlug) qs.set('category', params.categorySlug);
    if (params.search) qs.set('search', params.search);
    return requestJson<{ category: Category | null; products: Product[]; total: number }>(
      `/api/products?${qs.toString()}`,
    );
  },

  validateCoupon: (code: string, subtotal: number) =>
    requestJson<{ code: string; description: string; discountAmount: number }>(
      '/api/coupons/validate',
      { method: 'POST', body: JSON.stringify({ code, subtotal }) },
    ),

  register: (payload: { name: string; email: string; phone: string; password: string }) =>
    requestJson<{ token: string; user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProfile: (token: string, payload: { name: string; phone: string }) =>
    requestJson<{ user: PublicUser }>(
      '/api/auth/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    ),

  addAddress: (
    token: string,
    payload: {
      label: string;
      recipientName: string;
      phone: string;
      street: string;
      city: string;
      state: string;
      postalCode: string;
      isDefault?: boolean;
    },
  ) =>
    requestJson<{ user: PublicUser }>(
      '/api/auth/addresses',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  deleteAddress: (token: string, addressId: string) =>
    requestJson<{ user: PublicUser }>(
      `/api/auth/addresses/${encodeURIComponent(addressId)}`,
      { method: 'DELETE' },
      token,
    ),

  getMyOrders: (token: string) =>
    requestJson<{ orders: Order[] }>('/api/orders/my', {}, token),

  trackOrder: (orderNumber: string, phone?: string) =>
    requestJson<{
      order: Pick<
        Order,
        | 'orderNumber'
        | 'orderStatus'
        | 'paymentMethod'
        | 'paymentStatus'
        | 'totalAmount'
        | 'items'
        | 'createdAt'
        | 'updatedAt'
      >;
    }>(
      `/api/orders/track/${encodeURIComponent(orderNumber)}${phone ? `?phone=${encodeURIComponent(phone)}` : ''}`,
    ),

  createRazorpayOrder: (
    payload: {
      items: { productId: string; variantLabel: string; quantity: number; isFreebie?: boolean }[];
      couponCode?: string;
      applyFreeDeliveryPass?: boolean;
    },
    token?: string | null,
  ) =>
    requestJson<{
      orderId: string;
      amount: number;
      currency: string;
      keyId: string;
      totalAmount: number;
    }>(
      '/api/payments/razorpay/order',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  createOrder: (
    payload: {
      items: { productId: string; variantLabel: string; quantity: number; isFreebie?: boolean }[];
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      shippingAddress: string;
      paymentMethod: PaymentMethod;
      couponCode?: string;
      applyFreeDeliveryPass?: boolean;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    },
    token?: string | null,
  ) =>
    requestJson<{
      order: Order;
      notifications: { owner: string; customer: string; ownerWhatsappUrl?: string };
    }>(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  getAdminStatus: () =>
    requestJson<{ needsSetup: boolean; envConfigured: boolean }>('/api/admin/status'),

  setupAdmin: (password: string) =>
    requestJson<{ token: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  loginAdmin: (password: string) =>
    requestJson<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  getAdminOverview: (token: string) =>
    requestJson<AdminOverviewResponse>('/api/admin/overview', {}, token),

  createProduct: (token: string, payload: Record<string, unknown>) =>
    requestJson<{ product: Product }>(
      '/api/admin/products',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  updateProduct: (token: string, id: string, payload: Record<string, unknown>) =>
    requestJson<{ product: Product }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    ),

  deleteProduct: (token: string, id: string) =>
    requestJson<{ deleted: boolean }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    ),

  createCategory: (
    token: string,
    payload: { name: string; description: string; shelfColor: string },
  ) =>
    requestJson<{ category: Category }>(
      '/api/admin/categories',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  updateOrderStatus: (token: string, orderId: string, status: OrderStatus) =>
    requestJson<{ order: Order; whatsappLog: WhatsAppLog }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    ),

  downloadSalesCsv: async (token: string) => {
    const res = await fetch('/api/admin/reports/sales.csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Unable to download Excel/CSV report.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'goldenhive-sales-report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
