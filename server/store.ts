import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Address,
  Category,
  Coupon,
  Order,
  Product,
  PublicUser,
  UserRole,
  WhatsAppLog,
} from '../src/types.ts';
import {
  SEED_PRODUCT_IMAGES,
  createSeedCategories,
  createSeedCoupons,
  createSeedOrders,
  createSeedProducts,
  createSeedWhatsAppLogs,
} from './seed.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  addresses: Address[];
  createdAt: string;
}

export interface StoreSchema {
  adminPasswordHash?: string;
  users: StoredUser[];
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  whatsappLogs: WhatsAppLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Session signing key: uses env var if provided, otherwise strong per-process random bytes
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function createInitialStore(): StoreSchema {
  return {
    users: [],
    categories: createSeedCategories(),
    products: createSeedProducts(),
    coupons: createSeedCoupons(),
    orders: createSeedOrders(),
    whatsappLogs: createSeedWhatsAppLogs(),
  };
}

let storeCache: StoreSchema | null = null;

const DAILY_CATEGORY_ORDER = [
  'vegetables',
  'fruits',
  'dairy',
  'masala-spices',
  'rice-grains',
  'groceries',
  'snacks-beverages',
  'home-essentials',
  'personal-care',
  'cleaning-products',
];

export function getStore(): StoreSchema {
  if (storeCache) return storeCache;

  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Resolved store path escaped data directory.');
  }

  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
        // Non-destructively upgrade old shared category placeholders to unique product photography
        const seedCats = createSeedCategories();
        const seedCatMap = new Map(seedCats.map((c) => [c.id, c]));
        let changed = false;

        parsed.products = parsed.products.map((p) => {
          const nextImg = SEED_PRODUCT_IMAGES[p.id];
          if (nextImg && p.imageUrl.startsWith('/src/assets/images/cat_') && p.imageUrl !== nextImg) {
            changed = true;
            return { ...p, imageUrl: nextImg };
          }
          return p;
        });

        parsed.categories = parsed.categories
          .map((c) => {
            const sc = seedCatMap.get(c.id);
            if (sc && c.imageUrl !== sc.imageUrl && c.imageUrl.startsWith('/src/assets/images/cat_')) {
              changed = true;
              return { ...c, imageUrl: sc.imageUrl };
            }
            return c;
          })
          .sort((a, b) => {
            const ia = DAILY_CATEGORY_ORDER.indexOf(a.slug);
            const ib = DAILY_CATEGORY_ORDER.indexOf(b.slug);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
          });

        if (!Array.isArray(parsed.coupons)) {
          parsed.coupons = [];
          changed = true;
        }
        const seedCoupons = createSeedCoupons();
        const existingCodes = new Set(parsed.coupons.map((c) => c.code.toUpperCase()));
        for (const sc of seedCoupons) {
          if (!existingCodes.has(sc.code.toUpperCase())) {
            parsed.coupons.push(sc);
            changed = true;
          }
        }

        if (changed) {
          saveStore(parsed);
        }
        storeCache = parsed;
        return storeCache;
      }
    }
  } catch {
    // Re-seed if file is missing or unreadable
  }

  storeCache = createInitialStore();
  saveStore(storeCache);
  return storeCache;
}

export function saveStore(data: StoreSchema): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Resolved store path escaped data directory.');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
  storeCache = data;
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    addresses: user.addresses || [],
    createdAt: user.createdAt,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function safeStringEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
  exp: number;
}

export function signToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    sub: payload.sub,
    role: payload.role,
    email: payload.email,
    name: payload.name,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  if (!safeStringEquals(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!parsed.sub || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('studio://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_500_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Prevent Excel/Sheets formula injection
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export async function dispatchWhatsAppNotification(params: {
  order: Order;
  recipientRole: 'owner' | 'customer';
  recipientPhone: string;
  eventType: string;
  messageBody: string;
}): Promise<WhatsAppLog> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  let deliveryMode: 'whatsapp_api' | 'queued_local_log' = 'queued_local_log';

  if (token && phoneNumberId && params.recipientPhone && /\d{8,}/.test(params.recipientPhone)) {
    const cleanPhone = params.recipientPhone.replace(/[^\d]/g, '');
    try {
      const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: params.messageBody },
        }),
      });
      if (response.ok) {
        deliveryMode = 'whatsapp_api';
      }
    } catch {
      deliveryMode = 'queued_local_log';
    }
  }

  const log: WhatsAppLog = {
    id: `wa-${crypto.randomUUID().slice(0, 8)}`,
    orderId: params.order.id,
    orderNumber: params.order.orderNumber,
    recipientRole: params.recipientRole,
    recipientPhone: params.recipientPhone || 'owner_number_via_env',
    eventType: params.eventType,
    messageBody: params.messageBody,
    deliveryMode,
    sentAt: new Date().toISOString(),
  };

  const store = getStore();
  store.whatsappLogs.unshift(log);
  if (store.whatsappLogs.length > 200) {
    store.whatsappLogs = store.whatsappLogs.slice(0, 200);
  }
  saveStore(store);
  return log;
}
