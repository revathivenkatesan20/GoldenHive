import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  Address,
  AdminCustomerSummary,
  Coupon,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductVariant,
  SalesReport,
} from './src/types.ts';
import {
  dispatchWhatsAppNotification,
  escapeCsvCell,
  getStore,
  hashPassword,
  isValidImageUrl,
  safeStringEquals,
  saveStore,
  signToken,
  toPublicUser,
  verifyPassword,
  verifyToken,
  type SessionPayload,
} from './server/store.ts';

interface AuthRequest extends Request {
  auth?: SessionPayload;
}

const FREE_DELIVERY_THRESHOLD = 599;
const FLAT_DELIVERY_CHARGE = 49;
const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Placed',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];
const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Google Pay',
  'Card',
  'Net Banking',
  'COD',
];

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload || payload.role !== 'admin') {
    res.status(403).json({ error: 'Owner/Admin access required.' });
    return;
  }
  req.auth = payload;
  next();
}

function calculateCouponDiscount(subtotal: number, coupon: Coupon | undefined): number {
  if (!coupon || !coupon.isActive) return 0;
  if (subtotal < coupon.minOrderAmount) return 0;
  if (coupon.discountType === 'flat') {
    return Math.min(subtotal, Math.round(coupon.discountValue));
  }
  const computed = Math.round((subtotal * coupon.discountValue) / 100);
  return coupon.maxDiscount ? Math.min(computed, coupon.maxDiscount) : computed;
}

function buildSalesReport(): SalesReport {
  const store = getStore();
  const validOrders = store.orders.filter((o) => o.orderStatus !== 'Cancelled');

  // Build daily (last 7 days), weekly (last 4 weeks), monthly (last 6 months)
  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  const dayNames: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    dayNames.push(key);
    dailyMap.set(key, { revenue: 0, orders: 0 });
    void label;
  }

  for (const order of validOrders) {
    const dayKey = order.createdAt.slice(0, 10);
    const entry = dailyMap.get(dayKey);
    if (entry) {
      entry.revenue += order.totalAmount;
      entry.orders += 1;
    }
  }

  const daily = dayNames.map((key) => {
    const d = new Date(`${key}T00:00:00`);
    const entry = dailyMap.get(key) || { revenue: 0, orders: 0 };
    return {
      label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      revenue: entry.revenue,
      orders: entry.orders,
    };
  });

  const weekly = [3, 2, 1, 0].map((weeksAgo) => {
    const start = new Date();
    start.setDate(start.getDate() - (weeksAgo + 1) * 7 + 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setDate(end.getDate() - weeksAgo * 7);
    end.setHours(23, 59, 59, 999);
    const matching = validOrders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= start.getTime() && t <= end.getTime();
    });
    return {
      label: weeksAgo === 0 ? 'This Week' : `${weeksAgo}w ago`,
      revenue: matching.reduce((sum, o) => sum + o.totalAmount, 0),
      orders: matching.length,
    };
  });

  const monthly = [5, 4, 3, 2, 1, 0].map((monthsAgo) => {
    const d = new Date();
    d.setMonth(d.getMonth() - monthsAgo);
    const yr = d.getFullYear();
    const mo = d.getMonth();
    const matching = validOrders.filter((o) => {
      const od = new Date(o.createdAt);
      return od.getFullYear() === yr && od.getMonth() === mo;
    });
    return {
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
      revenue: matching.reduce((sum, o) => sum + o.totalAmount, 0),
      orders: matching.length,
    };
  });

  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const customerEmails = new Set<string>([
    ...store.users.filter((u) => u.role === 'customer').map((u) => u.email.toLowerCase()),
    ...store.orders.map((o) => o.customerEmail.toLowerCase()),
  ]);

  return {
    daily,
    weekly,
    monthly,
    totals: {
      revenue: totalRevenue,
      orders: validOrders.length,
      averageOrderValue: validOrders.length ? Math.round(totalRevenue / validOrders.length) : 0,
      customers: customerEmails.size,
      lowStockCount: store.products.filter((p) => p.stock <= 20).length,
    },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers for API responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---- Public Storefront Catalog ----
  app.get('/api/catalog', (_req, res) => {
    const store = getStore();
    res.json({
      categories: store.categories,
      products: store.products.filter((p) => p.isActive),
      coupons: store.coupons
        .filter((c) => c.isActive)
        .map((c) => ({
          code: c.code,
          description: c.description,
          discountType: c.discountType,
          discountValue: c.discountValue,
          minOrderAmount: c.minOrderAmount,
        })),
      delivery: {
        freeThreshold: FREE_DELIVERY_THRESHOLD,
        flatCharge: FLAT_DELIVERY_CHARGE,
      },
      integrations: {
        razorpayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
        ),
        whatsappConfigured: Boolean(
          process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
        ),
      },
    });
  });

  app.get('/api/products', (req, res) => {
    const store = getStore();
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : '';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let matchedCategory = null;
    if (categoryId) {
      matchedCategory = store.categories.find((c) => c.id === categoryId) || null;
    } else if (categorySlug) {
      matchedCategory = store.categories.find((c) => c.slug.toLowerCase() === categorySlug) || null;
    }

    const activeProducts = store.products.filter((p) => {
      if (!p.isActive) return false;
      if (categoryId && p.categoryId !== categoryId) return false;
      if (!categoryId && categorySlug) {
        if (!matchedCategory || p.categoryId !== matchedCategory.id) return false;
      }
      if (search) {
        const hay = `${p.name} ${p.description} ${p.categoryName} ${p.benefits.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({
      category: matchedCategory,
      products: activeProducts,
      total: activeProducts.length,
    });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code || !Number.isFinite(subtotal) || subtotal < 0) {
      res.status(400).json({ error: 'Invalid coupon or subtotal.' });
      return;
    }
    const store = getStore();
    const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon code not found or inactive.' });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Add ₹${Math.ceil(coupon.minOrderAmount - subtotal)} more to use ${coupon.code}.`,
      });
      return;
    }
    const discountAmount = calculateCouponDiscount(subtotal, coupon);
    res.json({ code: coupon.code, description: coupon.description, discountAmount });
  });

  // ---- Customer Auth ----
  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
      res.status(400).json({
        error: 'Provide a valid name, email address, and password (at least 6 characters).',
      });
      return;
    }

    const store = getStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      phone: phone || 'Not provided',
      passwordHash: hashPassword(password),
      role: 'customer' as const,
      addresses: [],
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    saveStore(store);

    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });
    res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const store = getStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });
    res.json({ token, user: toPublicUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    if (req.auth?.role === 'admin') {
      res.json({
        user: {
          id: 'admin-owner',
          name: 'Store Owner',
          email: req.auth.email,
          phone: process.env.WHATSAPP_OWNER_NUMBER || 'Configured in .env',
          role: 'admin',
          addresses: [],
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(400).json({ error: 'Customer profile route.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    user.name = name;
    user.phone = phone;
    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/addresses', requireAuth, (req: AuthRequest, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const label = String(req.body?.label || 'Home').trim();
    const recipientName = String(req.body?.recipientName || user.name).trim();
    const phone = String(req.body?.phone || user.phone).trim();
    const street = String(req.body?.street || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const postalCode = String(req.body?.postalCode || '').trim();

    if (!street || !city || !postalCode) {
      res.status(400).json({ error: 'Street address, city, and postal code are required.' });
      return;
    }

    const address: Address = {
      id: `addr-${crypto.randomUUID().slice(0, 8)}`,
      label,
      recipientName,
      phone,
      street,
      city,
      state,
      postalCode,
      isDefault: user.addresses.length === 0 || Boolean(req.body?.isDefault),
    };
    if (address.isDefault) {
      user.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    user.addresses.push(address);
    saveStore(store);
    res.status(201).json({ user: toPublicUser(user) });
  });

  app.delete('/api/auth/addresses/:id', requireAuth, (req: AuthRequest, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  // ---- Customer Orders & Tracking ----
  app.get('/api/orders/my', requireAuth, (req: AuthRequest, res) => {
    const store = getStore();
    const orders = store.orders.filter(
      (o) =>
        o.userId === req.auth?.sub ||
        o.customerEmail.toLowerCase() === (req.auth?.email || '').toLowerCase(),
    );
    res.json({ orders });
  });

  app.get('/api/orders/track/:orderNumber', (req, res) => {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const phone = String(req.query.phone || '').replace(/[^\d]/g, '');
    const store = getStore();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      res.status(404).json({ error: 'Order number not found.' });
      return;
    }
    const orderDigits = order.customerPhone.replace(/[^\d]/g, '');
    if (phone && orderDigits && !orderDigits.endsWith(phone.slice(-6))) {
      res.status(403).json({ error: 'Phone number does not match this order.' });
      return;
    }
    res.json({
      order: {
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        totalAmount: order.totalAmount,
        items: order.items,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });
  });

  // ---- Checkout & Razorpay-compatible Payment Routes ----
  app.post('/api/orders', async (req: AuthRequest, res) => {
    const token = extractBearer(req);
    const session = token ? verifyToken(token) : null;

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const customerName = String(req.body?.customerName || '').trim();
    const customerEmail = String(req.body?.customerEmail || '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const shippingAddress = String(req.body?.shippingAddress || '').trim();
    const paymentMethod = String(req.body?.paymentMethod || 'COD') as PaymentMethod;
    const couponCode = String(req.body?.couponCode || '').trim().toUpperCase();

    if (
      rawItems.length === 0 ||
      customerName.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) ||
      customerPhone.replace(/[^\d]/g, '').length < 8 ||
      shippingAddress.length < 8
    ) {
      res.status(400).json({
        error: 'Complete your name, valid email, mobile number, delivery address, and cart items.',
      });
      return;
    }

    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method.' });
      return;
    }

    const store = getStore();
    const customerHistoryOrders = session
      ? store.orders.filter(
          (o) =>
            o.orderStatus !== 'Cancelled' &&
            (o.userId === session.sub ||
              o.customerEmail.toLowerCase() === session.email.toLowerCase()),
        )
      : [];
    const customerOrderCount = customerHistoryOrders.length;
    const customerTotalSpent = customerHistoryOrders.reduce((s, o) => s + o.totalAmount, 0);
    const eligibleFreebie = customerOrderCount >= 3;
    const eligibleFreeDelivery =
      customerTotalSpent >= 999 || Boolean(req.body?.applyFreeDeliveryPass && eligibleFreebie);

    const verifiedItems: OrderItem[] = [];
    let subtotal = 0;
    let freebieClaimed = false;

    for (const raw of rawItems) {
      const productId = String(raw?.productId || '');
      const variantLabel = String(raw?.variantLabel || '');
      const quantity = Math.floor(Number(raw?.quantity || 0));
      const requestedFreebie = Boolean(raw?.isFreebie);

      if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }

      const product = store.products.find((p) => p.id === productId && p.isActive);
      if (!product) {
        res.status(400).json({ error: 'One or more products are no longer available.' });
        return;
      }

      const variant = product.variants.find((v) => v.label === variantLabel) || product.variants[0];
      const available = variant ? variant.stock : product.stock;
      if (quantity > available) {
        res.status(400).json({
          error: `Only ${available} unit(s) left for ${product.name} (${variant?.label || 'standard'}).`,
        });
        return;
      }

      const grantFreebie = requestedFreebie && !freebieClaimed && eligibleFreebie && quantity === 1;
      if (grantFreebie) {
        freebieClaimed = true;
      }

      const unitPrice = grantFreebie ? 0 : variant ? variant.price : product.price;
      const lineTotal = unitPrice * quantity;
      subtotal += lineTotal;

      verifiedItems.push({
        productId: product.id,
        productName: product.name,
        variantLabel: variant ? variant.label : 'Standard',
        quantity,
        unitPrice,
        lineTotal,
        isFreebie: grantFreebie || undefined,
      });
    }

    const coupon = couponCode
      ? store.coupons.find((c) => c.code.toUpperCase() === couponCode && c.isActive)
      : undefined;
    const discountAmount = calculateCouponDiscount(subtotal, coupon);
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const deliveryCharge =
      afterDiscount >= FREE_DELIVERY_THRESHOLD ||
      (Boolean(req.body?.applyFreeDeliveryPass) && eligibleFreeDelivery)
        ? 0
        : FLAT_DELIVERY_CHARGE;
    const totalAmount = afterDiscount + deliveryCharge;

    // Deduct stock atomically inside store
    for (const item of verifiedItems) {
      const product = store.products.find((p) => p.id === item.productId);
      if (product) {
        const variant = product.variants.find((v) => v.label === item.variantLabel);
        if (variant) {
          variant.stock = Math.max(0, variant.stock - item.quantity);
        }
        product.stock = Math.max(
          0,
          product.variants.reduce((sum, v) => sum + v.stock, 0),
        );
        product.updatedAt = new Date().toISOString();
      }
    }

    const isOnline = paymentMethod !== 'COD';
    const orderNumber = `GH-${new Date().getFullYear()}-${1045 + store.orders.length}`;
    const razorpayOrderId = isOnline
      ? `order_${crypto.randomBytes(6).toString('hex')}`
      : undefined;
    const razorpayPaymentId =
      isOnline && req.body?.razorpayPaymentId
        ? String(req.body.razorpayPaymentId)
        : isOnline
          ? `pay_${crypto.randomBytes(6).toString('hex')}`
          : undefined;

    const order: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber,
      userId: session?.sub,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      items: verifiedItems,
      subtotal,
      couponCode: discountAmount > 0 ? coupon?.code : undefined,
      discountAmount,
      deliveryCharge,
      totalAmount,
      paymentMethod,
      paymentStatus: isOnline ? 'paid' : 'pending_cod',
      razorpayOrderId,
      razorpayPaymentId,
      orderStatus: 'Placed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.orders.unshift(order);
    saveStore(store);

    // Automatic WhatsApp Business API notifications (owner alert + customer confirmation)
    const ownerNumber = process.env.WHATSAPP_OWNER_NUMBER || 'owner_number_via_env';
    const ownerLog = await dispatchWhatsAppNotification({
      order,
      recipientRole: 'owner',
      recipientPhone: ownerNumber,
      eventType: 'order_placed_owner_alert',
      messageBody: `New Order ${order.orderNumber} from ${order.customerName} (${order.customerPhone}). Total: ₹${order.totalAmount} (${order.paymentMethod} · ${order.paymentStatus === 'paid' ? 'Paid' : 'COD'}). Items: ${order.items.length}. Ship to: ${order.shippingAddress}`,
    });
    const customerLog = await dispatchWhatsAppNotification({
      order,
      recipientRole: 'customer',
      recipientPhone: order.customerPhone,
      eventType: 'order_confirmed_customer',
      messageBody: `GoldenHive Market: Order ${order.orderNumber} for ₹${order.totalAmount} is confirmed. Track live anytime using your order number.`,
    });

    res.status(201).json({
      order,
      notifications: { owner: ownerLog.deliveryMode, customer: customerLog.deliveryMode },
    });
  });

  app.post('/api/payments/razorpay/verify', (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      res.json({ verified: true, mode: 'sandbox_ready' });
      return;
    }
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ verified: false, error: 'Missing Razorpay verification fields.' });
      return;
    }
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${String(razorpay_order_id)}|${String(razorpay_payment_id)}`)
      .digest('hex');
    const valid = safeStringEquals(expected, String(razorpay_signature));
    res.status(valid ? 200 : 400).json({ verified: valid, mode: 'razorpay_live' });
  });

  // ---- Owner / Admin Authentication (Env Passcode OR One-Time First-Run Setup) ----
  app.get('/api/admin/status', (_req, res) => {
    const store = getStore();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      needsSetup: !hasEnvPasscode && !store.adminPasswordHash,
      envConfigured: hasEnvPasscode,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const store = getStore();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    if (hasEnvPasscode || store.adminPasswordHash) {
      res.status(409).json({ error: 'Admin access is already configured.' });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose an admin password of at least 8 characters.' });
      return;
    }
    store.adminPasswordHash = hashPassword(password);
    saveStore(store);

    const token = signToken({
      sub: 'admin-owner',
      role: 'admin',
      email: 'owner@goldenhive.market',
      name: 'Store Owner',
    });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password || '');
    const store = getStore();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    let authorized = false;
    if (envPasscode) {
      authorized = safeStringEquals(password, envPasscode);
    } else if (store.adminPasswordHash) {
      authorized = verifyPassword(password, store.adminPasswordHash);
    } else {
      res.status(400).json({ error: 'Please complete first-time owner setup first.' });
      return;
    }

    if (!authorized) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }

    const token = signToken({
      sub: 'admin-owner',
      role: 'admin',
      email: 'owner@goldenhive.market',
      name: 'Store Owner',
    });
    res.json({ token });
  });

  // ---- Protected Admin Routes ----
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = getStore();
    const customerMap = new Map<string, AdminCustomerSummary>();

    for (const user of store.users) {
      if (user.role !== 'customer') continue;
      customerMap.set(user.email.toLowerCase(), {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        totalOrders: 0,
        totalSpent: 0,
        addresses: user.addresses,
      });
    }

    for (const order of store.orders) {
      const key = order.customerEmail.toLowerCase();
      const existing = customerMap.get(key) || {
        id: order.userId || `guest-${key}`,
        name: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone,
        totalOrders: 0,
        totalSpent: 0,
        addresses: [],
      };
      existing.totalOrders += 1;
      if (order.orderStatus !== 'Cancelled') {
        existing.totalSpent += order.totalAmount;
      }
      if (!existing.lastOrderDate || order.createdAt > existing.lastOrderDate) {
        existing.lastOrderDate = order.createdAt;
      }
      customerMap.set(key, existing);
    }

    res.json({
      categories: store.categories,
      products: store.products,
      coupons: store.coupons,
      orders: store.orders,
      customers: Array.from(customerMap.values()).sort((a, b) => b.totalSpent - a.totalSpent),
      whatsappLogs: store.whatsappLogs,
      salesReport: buildSalesReport(),
    });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const store = getStore();
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const categoryId = String(body.categoryId || '');
    const category = store.categories.find((c) => c.id === categoryId);
    const description = String(body.description || '').trim();
    const imageUrl = String(body.imageUrl || category?.imageUrl || '').trim();
    const price = Number(body.price || 0);
    const originalPrice = Number(body.originalPrice || price);
    const stock = Math.max(0, Math.floor(Number(body.stock || 0)));

    if (!name || !category || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Valid name, category, and positive price are required.' });
      return;
    }
    if (!isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Image must be an https URL, asset path, or PNG/JPG/WebP upload.' });
      return;
    }

    const safeOriginal = Math.max(price, Number.isFinite(originalPrice) ? originalPrice : price);
    const discountPercent =
      safeOriginal > price ? Math.round(((safeOriginal - price) / safeOriginal) * 100) : 0;

    const rawVariants: ProductVariant[] =
      Array.isArray(body.variants) && body.variants.length > 0
        ? body.variants.map((v: Partial<ProductVariant>) => ({
            label: String(v.label || 'Standard').trim(),
            price: Math.max(1, Number(v.price || price)),
            originalPrice: Math.max(Number(v.price || price), Number(v.originalPrice || safeOriginal)),
            stock: Math.max(0, Math.floor(Number(v.stock ?? stock))),
          }))
        : [{ label: String(body.unitLabel || '500 g').trim(), price, originalPrice: safeOriginal, stock }];

    const benefits = Array.isArray(body.benefits)
      ? body.benefits.map((b: unknown) => String(b).trim()).filter(Boolean)
      : String(body.benefitsText || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);

    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      sku: String(body.sku || `GH-${crypto.randomBytes(2).toString('hex').toUpperCase()}`),
      categoryId: category.id,
      categoryName: category.name,
      name,
      description: description || 'Carefully sourced daily supermarket essential.',
      benefits: benefits.length > 0 ? benefits : ['Freshly stocked & quality inspected'],
      imageUrl,
      price,
      originalPrice: safeOriginal,
      discountPercent,
      stock: rawVariants.reduce((sum, v) => sum + v.stock, 0),
      variants: rawVariants,
      isActive: body.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };

    store.products.unshift(product);
    saveStore(store);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const body = req.body || {};

    if (body.categoryId) {
      const cat = store.categories.find((c) => c.id === body.categoryId);
      if (cat) {
        product.categoryId = cat.id;
        product.categoryName = cat.name;
      }
    }
    if (typeof body.name === 'string' && body.name.trim()) product.name = body.name.trim();
    if (typeof body.description === 'string') product.description = body.description.trim();
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
      if (!isValidImageUrl(body.imageUrl)) {
        res.status(400).json({ error: 'Invalid image URL or upload format.' });
        return;
      }
      product.imageUrl = body.imageUrl.trim();
    }
    if (Array.isArray(body.benefits)) {
      product.benefits = body.benefits.map((b: unknown) => String(b).trim()).filter(Boolean);
    }
    if (body.price !== undefined) {
      const nextPrice = Number(body.price);
      if (Number.isFinite(nextPrice) && nextPrice > 0) {
        const ratio = product.price > 0 ? nextPrice / product.price : 1;
        product.price = Math.round(nextPrice);
        product.variants = product.variants.map((v, i) =>
          i === 0 ? { ...v, price: product.price } : { ...v, price: Math.max(1, Math.round(v.price * ratio)) },
        );
      }
    }
    if (body.originalPrice !== undefined) {
      const nextOrig = Number(body.originalPrice);
      if (Number.isFinite(nextOrig) && nextOrig >= product.price) {
        product.originalPrice = Math.round(nextOrig);
        if (product.variants[0]) product.variants[0].originalPrice = product.originalPrice;
      } else if (nextOrig < product.price) {
        product.originalPrice = product.price;
      }
    }
    product.discountPercent =
      product.originalPrice > product.price
        ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
        : 0;

    if (body.stock !== undefined) {
      const nextStock = Math.max(0, Math.floor(Number(body.stock)));
      product.stock = nextStock;
      if (product.variants.length > 0) {
        const per = Math.floor(nextStock / product.variants.length);
        let rem = nextStock - per * product.variants.length;
        product.variants = product.variants.map((v) => {
          const share = per + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
          return { ...v, stock: share };
        });
      }
    }
    if (typeof body.isActive === 'boolean') product.isActive = body.isActive;
    product.updatedAt = new Date().toISOString();

    saveStore(store);
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== req.params.id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveStore(store);
    res.json({ deleted: true });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const store = getStore();
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const shelfColor = /^#[0-9A-Fa-f]{6}$/.test(String(req.body?.shelfColor || ''))
      ? String(req.body.shelfColor)
      : '#FF6A1F';
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const category = {
      id: `cat-${slug}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      slug,
      aisleNumber: store.categories.length + 1,
      description: description || `${name} aisle essentials.`,
      imageUrl: store.categories[0]?.imageUrl || '',
      shelfColor,
    };
    store.categories.push(category);
    saveStore(store);
    res.status(201).json({ category });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const nextStatus = String(req.body?.status || '') as OrderStatus;
    if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    order.orderStatus = nextStatus;
    order.updatedAt = new Date().toISOString();
    saveStore(store);

    const log = await dispatchWhatsAppNotification({
      order,
      recipientRole: 'customer',
      recipientPhone: order.customerPhone,
      eventType: `order_status_${nextStatus.toLowerCase().replace(/\s+/g, '_')}`,
      messageBody: `GoldenHive Market update: Your order ${order.orderNumber} is now "${nextStatus}". Thank you for shopping with us!`,
    });

    res.json({ order, whatsappLog: log });
  });

  app.get('/api/admin/reports/sales.csv', requireAdmin, (_req, res) => {
    const store = getStore();
    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'Email',
      'Phone',
      'Address',
      'Items Count',
      'Subtotal (INR)',
      'Coupon',
      'Discount (INR)',
      'Delivery (INR)',
      'Total (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
    ];
    const rows = store.orders.map((o) => [
      o.orderNumber,
      o.createdAt.slice(0, 10),
      o.customerName,
      o.customerEmail,
      o.customerPhone,
      o.shippingAddress,
      o.items.reduce((sum, i) => sum + i.quantity, 0),
      o.subtotal,
      o.couponCode || '',
      o.discountAmount,
      o.deliveryCharge,
      o.totalAmount,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="goldenhive-sales-report.csv"');
    res.send(csvContent);
  });

  // ---- Vite Dev Middleware / Static Dist ----
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`GoldenHive Market server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
