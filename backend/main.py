"""GoldenHive Market — FastAPI + SQLAlchemy 2.0 + PostgreSQL backend.

Preserves the exact REST API contract and camelCase JSON shapes expected by src/api.ts.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Optional
from urllib.parse import quote

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from backend.config import (
    ADMIN_PASSCODE,
    APP_URL,
    CORS_ORIGINS,
    DAILY_CATEGORY_ORDER,
    DIST_DIR,
    FLAT_DELIVERY_CHARGE,
    FREE_DELIVERY_THRESHOLD,
    RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_WHATSAPP_FROM,
    WHATSAPP_ACCESS_TOKEN,
    WHATSAPP_OWNER_NUMBER,
    WHATSAPP_PHONE_NUMBER_ID,
)
from backend.database import Base, SessionLocal, engine, get_db
from backend.models import (
    Address,
    AppSetting,
    Category,
    Coupon,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    User,
    WhatsAppNotification,
)
from backend.schemas import (
    AddressCreateRequest,
    AdminAuthRequest,
    CategoryCreateRequest,
    CouponValidateRequest,
    CreateOrderRequest,
    LoginRequest,
    OrderStatusPatchRequest,
    ProductCreateRequest,
    ProductUpdateRequest,
    ProfileUpdateRequest,
    RazorpayCreateOrderRequest,
    RazorpayVerifyRequest,
    RegisterRequest,
)
from backend.security import (
    escape_csv_cell,
    extract_bearer,
    hash_password,
    is_valid_image_url,
    require_admin,
    require_auth,
    safe_string_equals,
    sign_token,
    verify_password,
    verify_token,
)
from backend.seed import seed_from_store_json

ALLOWED_ORDER_STATUSES = [
    "Placed",
    "Packed",
    "Out for Delivery",
    "Delivered",
    "Cancelled",
]
ALLOWED_PAYMENT_METHODS = [
    "UPI",
    "Google Pay",
    "Card",
    "Net Banking",
    "COD",
]
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
ADMIN_HASH_KEY = "admin_password_hash"


# ---- Serializers matching src/types.ts camelCase shapes ----
def _inr(value: Decimal | float | int | None) -> int:
    if value is None:
        return 0
    return int(round(float(value)))


def _iso(dt: datetime | None) -> str:
    if dt is None:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def serialize_address(addr: Address) -> dict[str, Any]:
    return {
        "id": addr.id,
        "label": addr.label,
        "recipientName": addr.recipient_name,
        "phone": addr.phone,
        "street": addr.street,
        "city": addr.city,
        "state": addr.state,
        "postalCode": addr.postal_code,
        "isDefault": bool(addr.is_default),
    }


def serialize_public_user(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "addresses": [serialize_address(a) for a in user.addresses],
        "createdAt": _iso(user.created_at),
    }


def serialize_category(cat: Category) -> dict[str, Any]:
    return {
        "id": cat.id,
        "name": cat.name,
        "slug": cat.slug,
        "aisleNumber": cat.aisle_number,
        "description": cat.description,
        "imageUrl": cat.image_url,
        "shelfColor": cat.shelf_color,
    }


def serialize_variant(v: ProductVariant) -> dict[str, Any]:
    return {
        "label": v.label,
        "price": _inr(v.price),
        "originalPrice": _inr(v.original_price),
        "stock": int(v.stock),
    }


def serialize_product(p: Product) -> dict[str, Any]:
    return {
        "id": p.id,
        "sku": p.sku,
        "categoryId": p.category_id,
        "categoryName": p.category.name if p.category else "",
        "name": p.name,
        "description": p.description,
        "benefits": list(p.benefits or []),
        "imageUrl": p.image_url,
        "price": _inr(p.price),
        "originalPrice": _inr(p.original_price),
        "discountPercent": int(p.discount_percent),
        "stock": int(p.stock),
        "variants": [serialize_variant(v) for v in p.variants],
        "isActive": bool(p.is_active),
        "featured": bool(p.featured),
        "createdAt": _iso(p.created_at),
        "updatedAt": _iso(p.updated_at),
    }


def serialize_coupon(c: Coupon, public_only: bool = False) -> dict[str, Any]:
    out: dict[str, Any] = {
        "code": c.code,
        "description": c.description,
        "discountType": c.discount_type,
        "discountValue": _inr(c.discount_value),
        "minOrderAmount": _inr(c.min_order_amount),
    }
    if not public_only:
        out["maxDiscount"] = _inr(c.max_discount) if c.max_discount is not None else None
        out["isActive"] = bool(c.is_active)
    return out


def serialize_order_item(item: OrderItem) -> dict[str, Any]:
    out: dict[str, Any] = {
        "productId": item.product_id,
        "productName": item.product_name,
        "variantLabel": item.variant_label,
        "quantity": int(item.quantity),
        "unitPrice": _inr(item.unit_price),
        "lineTotal": _inr(item.line_total),
    }
    if item.is_freebie:
        out["isFreebie"] = True
    return out


def serialize_order(order: Order) -> dict[str, Any]:
    return {
        "id": order.id,
        "orderNumber": order.order_number,
        "userId": order.user_id,
        "customerName": order.customer_name,
        "customerEmail": order.customer_email,
        "customerPhone": order.customer_phone,
        "shippingAddress": order.shipping_address,
        "items": [serialize_order_item(i) for i in order.items],
        "subtotal": _inr(order.subtotal),
        "couponCode": order.coupon_code,
        "discountAmount": _inr(order.discount_amount),
        "deliveryCharge": _inr(order.delivery_charge),
        "totalAmount": _inr(order.total_amount),
        "paymentMethod": order.payment_method,
        "paymentStatus": order.payment_status,
        "razorpayOrderId": order.razorpay_order_id,
        "razorpayPaymentId": order.razorpay_payment_id,
        "orderStatus": order.order_status,
        "createdAt": _iso(order.created_at),
        "updatedAt": _iso(order.updated_at),
    }


def serialize_whatsapp_log(log: WhatsAppNotification) -> dict[str, Any]:
    return {
        "id": log.id,
        "orderId": log.order_id,
        "orderNumber": log.order_number,
        "recipientRole": log.recipient_role,
        "recipientPhone": log.recipient_phone,
        "eventType": log.event_type,
        "messageBody": log.message_body,
        "deliveryMode": log.delivery_mode,
        "sentAt": _iso(log.sent_at),
    }


def sort_categories(cats: list[Category]) -> list[Category]:
    def key(c: Category) -> int:
        try:
            return DAILY_CATEGORY_ORDER.index(c.slug)
        except ValueError:
            return 99

    return sorted(cats, key=key)


def calculate_coupon_discount(subtotal: int, coupon: Optional[Coupon]) -> int:
    if not coupon or not coupon.is_active:
        return 0
    if subtotal < _inr(coupon.min_order_amount):
        return 0
    if coupon.discount_type == "flat":
        return min(subtotal, _inr(coupon.discount_value))
    computed = round((subtotal * float(coupon.discount_value)) / 100)
    if coupon.max_discount is not None:
        return min(computed, _inr(coupon.max_discount))
    return computed


def build_sales_report(db: Session) -> dict[str, Any]:
    orders = db.scalars(select(Order)).all()
    valid_orders = [o for o in orders if o.order_status != "Cancelled"]
    now = datetime.now(timezone.utc)

    # Daily (last 7 days)
    daily_keys: list[str] = []
    daily_map: dict[str, dict[str, int]] = {}
    for i in range(6, -1, -1):
        d = now - timedelta(days=i)
        key = d.strftime("%Y-%m-%d")
        daily_keys.append(key)
        daily_map[key] = {"revenue": 0, "orders": 0}

    for o in valid_orders:
        day_key = _iso(o.created_at)[:10]
        if day_key in daily_map:
            daily_map[day_key]["revenue"] += _inr(o.total_amount)
            daily_map[day_key]["orders"] += 1

    daily = []
    for key in daily_keys:
        d = datetime.strptime(key, "%Y-%m-%d")
        entry = daily_map[key]
        daily.append(
            {
                "label": d.strftime("%d %b"),
                "revenue": entry["revenue"],
                "orders": entry["orders"],
            }
        )

    # Weekly (last 4 weeks)
    weekly = []
    for weeks_ago in (3, 2, 1, 0):
        start = (now - timedelta(days=(weeks_ago + 1) * 7 - 1)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        end = (now - timedelta(days=weeks_ago * 7)).replace(
            hour=23, minute=59, second=59, microsecond=999999
        )
        matching = [
            o
            for o in valid_orders
            if start <= (o.created_at if o.created_at.tzinfo else o.created_at.replace(tzinfo=timezone.utc)) <= end
        ]
        weekly.append(
            {
                "label": "This Week" if weeks_ago == 0 else f"{weeks_ago}w ago",
                "revenue": sum(_inr(o.total_amount) for o in matching),
                "orders": len(matching),
            }
        )

    # Monthly (last 6 months)
    monthly = []
    for months_ago in (5, 4, 3, 2, 1, 0):
        total_months = now.year * 12 + (now.month - 1) - months_ago
        yr, mo = divmod(total_months, 12)
        mo += 1
        d = datetime(yr, mo, 1, tzinfo=timezone.utc)
        matching = [
            o
            for o in valid_orders
            if o.created_at.year == yr and o.created_at.month == mo
        ]
        monthly.append(
            {
                "label": d.strftime("%b"),
                "revenue": sum(_inr(o.total_amount) for o in matching),
                "orders": len(matching),
            }
        )

    total_revenue = sum(_inr(o.total_amount) for o in valid_orders)
    user_emails = {
        e.lower()
        for e in db.scalars(select(User.email).where(User.role == "customer")).all()
    }
    order_emails = {o.customer_email.lower() for o in orders}
    low_stock_count = (
        db.scalar(select(func.count()).select_from(Product).where(Product.stock <= 20)) or 0
    )

    return {
        "daily": daily,
        "weekly": weekly,
        "monthly": monthly,
        "totals": {
            "revenue": total_revenue,
            "orders": len(valid_orders),
            "averageOrderValue": round(total_revenue / len(valid_orders)) if valid_orders else 0,
            "customers": len(user_emails | order_emails),
            "lowStockCount": int(low_stock_count),
        },
    }


def _normalize_wa_phone(phone: str) -> str:
    digits = re.sub(r"[^\d]", "", phone or "")
    if len(digits) == 10:
        return f"91{digits}"
    return digits if len(digits) >= 8 else ""


def build_customer_order_whatsapp_message(order: Order, status: str) -> str:
    status_hints = {
        "Packed": "Your fresh basket is packed and ready for dispatch.",
        "Out for Delivery": "Your order is on the way to your doorstep!",
        "Delivered": "Your order has been delivered. Enjoy your fresh groceries!",
        "Cancelled": "Your order has been cancelled. Reply here if you need any help.",
    }
    hint = status_hints.get(
        status,
        "We have received your order and will pack it fresh shortly.",
    )
    items_lines = []
    for item in order.items:
        price_text = "FREE" if item.is_freebie else f"₹{_inr(item.line_total)}"
        items_lines.append(
            f"• {item.product_name} ({item.variant_label}) × {item.quantity} — {price_text}"
        )
    payment_label = (
        "Paid"
        if order.payment_status == "paid"
        else ("Payment Failed" if order.payment_status == "failed" else "Cash on Delivery")
    )
    lines = [
        f"Hello {order.customer_name or 'Customer'},",
        "Here are your *GoldenHive Market* order details:",
        "",
        f"Order ID: *{order.order_number}*",
        f"Status: *{status}*",
        hint,
        "",
        "Items:",
        *items_lines,
        "",
        f"Subtotal: ₹{_inr(order.subtotal)}",
    ]
    if (order.discount_amount or 0) > 0:
        coupon_tag = f" ({order.coupon_code})" if order.coupon_code else ""
        lines.append(f"Discount{coupon_tag}: -₹{_inr(order.discount_amount)}")
    delivery_text = f"₹{_inr(order.delivery_charge)}" if (order.delivery_charge or 0) > 0 else "FREE"
    track_url = f"{APP_URL}/track?order={quote(order.order_number, safe='')}"
    shop_url = f"{APP_URL}/catalog"
    lines.extend([
        f"Delivery: {delivery_text}",
        f"*Total: ₹{_inr(order.total_amount)}* ({order.payment_method} · {payment_label})",
        "",
        f"Deliver to: {order.shipping_address}",
        "",
        f"Track your order: {track_url}",
        f"Continue shopping: {shop_url}",
        "",
        "Thank you for shopping with GoldenHive Market!",
    ])
    return "\n".join(lines)


def _normalize_twilio_wa(value: str) -> str:
    raw = (value or "").strip()
    if raw.lower().startswith("whatsapp:"):
        raw = raw.split(":", 1)[1].strip()
    digits = _normalize_wa_phone(raw)
    return f"whatsapp:+{digits}" if digits else ""


async def dispatch_whatsapp_notification(
    db: Session,
    order: Order,
    recipient_role: str,
    recipient_phone: str,
    event_type: str,
    message_body: str,
) -> WhatsAppNotification:
    delivery_mode = "queued_local_log"
    clean_digits = _normalize_wa_phone(recipient_phone)
    twilio_configured = bool(
        TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_FROM
    )

    if twilio_configured and clean_digits:
        from_addr = _normalize_twilio_wa(TWILIO_WHATSAPP_FROM)
        to_addr = f"whatsapp:+{clean_digits}"
        endpoint = (
            f"https://api.twilio.com/2010-04-01/Accounts/"
            f"{quote(TWILIO_ACCOUNT_SID, safe='')}/Messages.json"
        )
        if from_addr:
            try:
                async with httpx.AsyncClient(timeout=20.0) as client:
                    resp = await client.post(
                        endpoint,
                        auth=(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
                        data={
                            "From": from_addr,
                            "To": to_addr,
                            "Body": message_body,
                        },
                    )
                if 200 <= resp.status_code < 300:
                    delivery_mode = "whatsapp_api"
                    try:
                        payload = resp.json()
                        print(
                            f"[Twilio WhatsApp] SENT {order.order_number} ({recipient_role}) "
                            f"to=***{clean_digits[-4:]} status={payload.get('status', 'queued')} "
                            f"sid={payload.get('sid', '')}"
                        )
                    except Exception:
                        print(f"[Twilio WhatsApp] SENT {order.order_number} ({recipient_role})")
                else:
                    try:
                        err_json = resp.json()
                        err_code = err_json.get("code", "")
                        err_msg = err_json.get("message", resp.text[:200])
                    except Exception:
                        err_code = ""
                        err_msg = resp.text[:200]
                    print(
                        f"[Twilio WhatsApp] Failed for {order.order_number} ({recipient_role}) "
                        f"from=***{from_addr[-4:]} to=***{clean_digits[-4:]}: "
                        f"HTTP {resp.status_code} code={err_code} msg={err_msg}"
                    )
            except httpx.HTTPError as exc:
                print(
                    f"[Twilio WhatsApp] Network error for {order.order_number}: "
                    f"{type(exc).__name__}: {exc}"
                )
                delivery_mode = "queued_local_log"
    elif (
        WHATSAPP_ACCESS_TOKEN
        and WHATSAPP_PHONE_NUMBER_ID
        and clean_digits
    ):
        endpoint = (
            f"https://graph.facebook.com/v20.0/"
            f"{quote(WHATSAPP_PHONE_NUMBER_ID, safe='')}/messages"
        )
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    endpoint,
                    headers={
                        "Authorization": f"Bearer {WHATSAPP_ACCESS_TOKEN}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "messaging_product": "whatsapp",
                        "to": clean_digits,
                        "type": "text",
                        "text": {"body": message_body},
                    },
                )
                if 200 <= resp.status_code < 300:
                    delivery_mode = "whatsapp_api"
                    try:
                        payload = resp.json()
                        msg_info = (payload.get("messages") or [{}])[0]
                        wa_id = ((payload.get("contacts") or [{}])[0]).get("wa_id", clean_digits)
                        masked = f"***{str(wa_id)[-4:]}" if wa_id else "unknown"
                        print(
                            f"[WhatsApp API] ACCEPTED {order.order_number} ({recipient_role}) "
                            f"to={masked} status={msg_info.get('message_status', 'ok')} "
                            f"id={msg_info.get('id', '')}"
                        )
                    except Exception:
                        print(f"[WhatsApp API] ACCEPTED {order.order_number} ({recipient_role})")
                else:
                    try:
                        err_info = resp.json().get("error", {})
                        err_code = err_info.get("code", "")
                        err_msg = err_info.get("message", resp.text[:200])
                    except Exception:
                        err_code = ""
                        err_msg = resp.text[:200]
                    print(
                        f"[WhatsApp API] Failed for {order.order_number} ({recipient_role}): "
                        f"HTTP {resp.status_code} code={err_code} msg={err_msg}"
                    )
        except httpx.HTTPError as exc:
            print(
                f"[WhatsApp API] Network error for {order.order_number}: "
                f"{type(exc).__name__}: {exc}"
            )
            delivery_mode = "queued_local_log"

    log = WhatsAppNotification(
        id=f"wa-{uuid.uuid4().hex[:8]}",
        order_id=order.id,
        order_number=order.order_number,
        recipient_role=recipient_role,
        recipient_phone=recipient_phone or "owner_number_via_env",
        event_type=event_type,
        message_body=message_body,
        delivery_mode=delivery_mode,
        sent_at=datetime.now(timezone.utc),
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def get_admin_password_hash(db: Session) -> Optional[str]:
    setting = db.get(AppSetting, ADMIN_HASH_KEY)
    return setting.value if setting and setting.value else None


# ---- App Lifespan ----
@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_from_store_json(db)
    yield


app = FastAPI(title="GoldenHive Market API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": str(exc.detail)})


# ---- Public Storefront Catalog ----
@app.get("/api/catalog")
def get_catalog(db: Session = Depends(get_db)):
    categories = sort_categories(list(db.scalars(select(Category)).all()))
    products = db.scalars(
        select(Product).where(Product.is_active.is_(True)).order_by(desc(Product.created_at))
    ).all()
    coupons = db.scalars(select(Coupon).where(Coupon.is_active.is_(True))).all()
    return {
        "categories": [serialize_category(c) for c in categories],
        "products": [serialize_product(p) for p in products],
        "coupons": [serialize_coupon(c, public_only=True) for c in coupons],
        "delivery": {
            "freeThreshold": FREE_DELIVERY_THRESHOLD,
            "flatCharge": FLAT_DELIVERY_CHARGE,
        },
        "integrations": {
            "razorpayConfigured": bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET),
            "whatsappConfigured": bool(
                (TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_FROM)
                or (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID)
            ),
            "twilioConfigured": bool(
                TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_FROM
            ),
        },
    }


@app.get("/api/products")
def get_products(
    categoryId: str = Query(default=""),
    category: str = Query(default=""),
    search: str = Query(default=""),
    db: Session = Depends(get_db),
):
    cat_id = categoryId.strip()
    cat_slug = category.strip().lower()
    term = search.strip().lower()

    matched_category: Optional[Category] = None
    if cat_id:
        matched_category = db.get(Category, cat_id)
    elif cat_slug:
        matched_category = db.scalar(
            select(Category).where(func.lower(Category.slug) == cat_slug)
        )

    stmt = select(Product).where(Product.is_active.is_(True))
    if cat_id:
        stmt = stmt.where(Product.category_id == cat_id)
    elif cat_slug:
        if matched_category is None:
            return {"category": None, "products": [], "total": 0}
        stmt = stmt.where(Product.category_id == matched_category.id)

    products = list(db.scalars(stmt.order_by(desc(Product.created_at))).all())
    if term:
        filtered = []
        for p in products:
            cat_name = p.category.name if p.category else ""
            hay = f"{p.name} {p.description} {cat_name} {' '.join(p.benefits or [])}".lower()
            if term in hay:
                filtered.append(p)
        products = filtered

    return {
        "category": serialize_category(matched_category) if matched_category else None,
        "products": [serialize_product(p) for p in products],
        "total": len(products),
    }


@app.post("/api/coupons/validate")
def validate_coupon(body: CouponValidateRequest, db: Session = Depends(get_db)):
    code = (body.code or "").strip().upper()
    subtotal = float(body.subtotal or 0)
    if not code or subtotal < 0:
        raise HTTPException(status_code=400, detail="Invalid coupon or subtotal.")

    coupon = db.scalar(
        select(Coupon).where(func.upper(Coupon.code) == code, Coupon.is_active.is_(True))
    )
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon code not found or inactive.")

    min_amt = _inr(coupon.min_order_amount)
    if subtotal < min_amt:
        import math

        raise HTTPException(
            status_code=400,
            detail=f"Add ₹{math.ceil(min_amt - subtotal)} more to use {coupon.code}.",
        )

    discount_amount = calculate_coupon_discount(round(subtotal), coupon)
    return {
        "code": coupon.code,
        "description": coupon.description,
        "discountAmount": discount_amount,
    }


# ---- Customer Auth ----
@app.post("/api/auth/register", status_code=201)
def register_user(body: RegisterRequest, db: Session = Depends(get_db)):
    name = (body.name or "").strip()
    email = (body.email or "").strip().lower()
    phone = (body.phone or "").strip()
    password = body.password or ""

    if len(name) < 2 or not EMAIL_RE.match(email) or len(password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Provide a valid name, email address, and password (at least 6 characters).",
        )

    existing = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        id=f"usr-{uuid.uuid4().hex[:8]}",
        name=name,
        email=email,
        phone=phone or "Not provided",
        password_hash=hash_password(password),
        role="customer",
        created_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = sign_token(sub=user.id, role=user.role, email=user.email, name=user.name)
    return {"token": token, "user": serialize_public_user(user)}


@app.post("/api/auth/login")
def login_user(body: LoginRequest, db: Session = Depends(get_db)):
    email = (body.email or "").strip().lower()
    password = body.password or ""

    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = sign_token(sub=user.id, role=user.role, email=user.email, name=user.name)
    return {"token": token, "user": serialize_public_user(user)}


@app.get("/api/auth/me")
def get_me(auth: dict[str, Any] = Depends(require_auth), db: Session = Depends(get_db)):
    if auth.get("role") == "admin":
        return {
            "user": {
                "id": "admin-owner",
                "name": "Store Owner",
                "email": auth.get("email", "owner@goldenhive.market"),
                "phone": WHATSAPP_OWNER_NUMBER or "Configured in .env",
                "role": "admin",
                "addresses": [],
                "createdAt": _iso(datetime.now(timezone.utc)),
            }
        }
    user = db.get(User, str(auth.get("sub")))
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")
    return {"user": serialize_public_user(user)}


@app.put("/api/auth/profile")
def update_profile(
    body: ProfileUpdateRequest,
    auth: dict[str, Any] = Depends(require_auth),
    db: Session = Depends(get_db),
):
    if auth.get("role") != "customer":
        raise HTTPException(status_code=400, detail="Customer profile route.")
    name = (body.name or "").strip()
    phone = (body.phone or "").strip()
    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters.")
    user = db.get(User, str(auth.get("sub")))
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")
    user.name = name
    user.phone = phone
    db.commit()
    db.refresh(user)
    return {"user": serialize_public_user(user)}


@app.post("/api/auth/addresses", status_code=201)
def add_address(
    body: AddressCreateRequest,
    auth: dict[str, Any] = Depends(require_auth),
    db: Session = Depends(get_db),
):
    user = db.get(User, str(auth.get("sub")))
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")

    street = (body.street or "").strip()
    city = (body.city or "").strip()
    postal_code = (body.postalCode or "").strip()
    if not street or not city or not postal_code:
        raise HTTPException(
            status_code=400, detail="Street address, city, and postal code are required."
        )

    is_default = len(user.addresses) == 0 or bool(body.isDefault)
    if is_default:
        for existing in user.addresses:
            existing.is_default = False

    addr = Address(
        id=f"addr-{uuid.uuid4().hex[:8]}",
        user_id=user.id,
        label=(body.label or "Home").strip(),
        recipient_name=(body.recipientName or user.name).strip(),
        phone=(body.phone or user.phone).strip(),
        street=street,
        city=city,
        state=(body.state or "").strip(),
        postal_code=postal_code,
        is_default=is_default,
    )
    db.add(addr)
    db.commit()
    db.refresh(user)
    return {"user": serialize_public_user(user)}


@app.delete("/api/auth/addresses/{address_id}")
def delete_address(
    address_id: str,
    auth: dict[str, Any] = Depends(require_auth),
    db: Session = Depends(get_db),
):
    user = db.get(User, str(auth.get("sub")))
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")
    addr = db.scalar(
        select(Address).where(Address.id == address_id, Address.user_id == user.id)
    )
    if addr:
        db.delete(addr)
        db.commit()
        db.refresh(user)
    return {"user": serialize_public_user(user)}


# ---- Customer Orders & Tracking ----
@app.get("/api/orders/my")
def get_my_orders(auth: dict[str, Any] = Depends(require_auth), db: Session = Depends(get_db)):
    sub = str(auth.get("sub") or "")
    email = str(auth.get("email") or "").lower()
    orders = db.scalars(
        select(Order)
        .where((Order.user_id == sub) | (func.lower(Order.customer_email) == email))
        .order_by(desc(Order.created_at))
    ).all()
    return {"orders": [serialize_order(o) for o in orders]}


@app.get("/api/orders/track/{order_number}")
def track_order(order_number: str, phone: str = Query(default=""), db: Session = Depends(get_db)):
    clean_num = order_number.strip().upper()
    digits = re.sub(r"[^\d]", "", phone or "")
    order = db.scalar(select(Order).where(func.upper(Order.order_number) == clean_num))
    if not order:
        raise HTTPException(status_code=404, detail="Order number not found.")
    order_digits = re.sub(r"[^\d]", "", order.customer_phone or "")
    if digits and order_digits and not order_digits.endswith(digits[-6:]):
        raise HTTPException(status_code=403, detail="Phone number does not match this order.")
    return {
        "order": {
            "orderNumber": order.order_number,
            "orderStatus": order.order_status,
            "paymentMethod": order.payment_method,
            "paymentStatus": order.payment_status,
            "totalAmount": _inr(order.total_amount),
            "items": [serialize_order_item(i) for i in order.items],
            "createdAt": _iso(order.created_at),
            "updatedAt": _iso(order.updated_at),
        }
    }


# ---- Checkout & Atomic Order Placement ----
@app.post("/api/orders", status_code=201)
async def create_order(
    body: CreateOrderRequest,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    token = extract_bearer(authorization)
    session = verify_token(token) if token else None

    customer_name = (body.customerName or "").strip()
    customer_email = (body.customerEmail or "").strip().lower()
    customer_phone = (body.customerPhone or "").strip()
    shipping_address = (body.shippingAddress or "").strip()
    payment_method = (body.paymentMethod or "COD").strip()
    coupon_code = (body.couponCode or "").strip().upper()

    if (
        len(body.items) == 0
        or len(customer_name) < 2
        or not EMAIL_RE.match(customer_email)
        or len(re.sub(r"[^\d]", "", customer_phone)) < 8
        or len(shipping_address) < 8
    ):
        raise HTTPException(
            status_code=400,
            detail="Complete your name, valid email, mobile number, delivery address, and cart items.",
        )

    if payment_method not in ALLOWED_PAYMENT_METHODS:
        raise HTTPException(status_code=400, detail="Unsupported payment method.")

    try:
        # Reward milestone eligibility for signed-in users
        customer_order_count = 0
        customer_total_spent = 0
        if session:
            sub = str(session.get("sub") or "")
            email = str(session.get("email") or "").lower()
            hist_orders = db.scalars(
                select(Order).where(
                    Order.order_status != "Cancelled",
                    (Order.user_id == sub) | (func.lower(Order.customer_email) == email),
                )
            ).all()
            customer_order_count = len(hist_orders)
            customer_total_spent = sum(_inr(o.total_amount) for o in hist_orders)

        eligible_freebie = customer_order_count >= 3
        eligible_free_delivery = customer_total_spent >= 999 or (
            bool(body.applyFreeDeliveryPass) and eligible_freebie
        )

        verified_items: list[tuple[OrderItem, Product, Optional[ProductVariant]]] = []
        subtotal = 0
        freebie_claimed = False

        # Lock product rows atomically inside the transaction
        for raw in body.items:
            qty = int(raw.quantity or 0)
            if not raw.productId or qty < 1 or qty > 50:
                raise HTTPException(status_code=400, detail="Invalid cart item quantity.")

            product = db.scalar(
                select(Product)
                .where(Product.id == raw.productId, Product.is_active.is_(True))
                .with_for_update(of=Product)
            )
            if not product:
                raise HTTPException(
                    status_code=400, detail="One or more products are no longer available."
                )

            variant = next(
                (v for v in product.variants if v.label == raw.variantLabel),
                product.variants[0] if product.variants else None,
            )
            available = int(variant.stock) if variant else int(product.stock)
            if qty > available:
                raise HTTPException(
                    status_code=400,
                    detail=f"Only {available} unit(s) left for {product.name} ({variant.label if variant else 'standard'}).",
                )

            grant_freebie = bool(raw.isFreebie) and not freebie_claimed and eligible_freebie and qty == 1
            if grant_freebie:
                freebie_claimed = True

            unit_price = 0 if grant_freebie else (_inr(variant.price) if variant else _inr(product.price))
            line_total = unit_price * qty
            subtotal += line_total

            verified_items.append(
                (
                    OrderItem(
                        id=f"oi-{uuid.uuid4().hex[:10]}",
                        product_id=product.id,
                        product_name=product.name,
                        variant_label=variant.label if variant else "Standard",
                        quantity=qty,
                        unit_price=Decimal(unit_price),
                        line_total=Decimal(line_total),
                        is_freebie=grant_freebie,
                    ),
                    product,
                    variant,
                )
            )

        coupon = (
            db.scalar(
                select(Coupon).where(
                    func.upper(Coupon.code) == coupon_code, Coupon.is_active.is_(True)
                )
            )
            if coupon_code
            else None
        )
        discount_amount = calculate_coupon_discount(subtotal, coupon)
        after_discount = max(0, subtotal - discount_amount)
        delivery_charge = (
            0
            if after_discount >= FREE_DELIVERY_THRESHOLD
            or (bool(body.applyFreeDeliveryPass) and eligible_free_delivery)
            else FLAT_DELIVERY_CHARGE
        )
        total_amount = after_discount + delivery_charge

        now = datetime.now(timezone.utc)
        # Deduct stock atomically
        for oi, product, variant in verified_items:
            if variant:
                variant.stock = max(0, int(variant.stock) - int(oi.quantity))
            if product.variants:
                product.stock = max(0, sum(int(v.stock) for v in product.variants))
            else:
                product.stock = max(0, int(product.stock) - int(oi.quantity))
            product.updated_at = now

        order_count = db.scalar(select(func.count()).select_from(Order)) or 0
        is_online = payment_method != "COD"
        razorpay_order_id: Optional[str] = None
        razorpay_payment_id: Optional[str] = None

        if is_online and RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
            rzp_oid = (body.razorpayOrderId or "").strip()
            rzp_pid = (body.razorpayPaymentId or "").strip()
            rzp_sig = (body.razorpaySignature or "").strip()
            if not rzp_oid or not rzp_pid or not rzp_sig:
                raise HTTPException(
                    status_code=400,
                    detail="Payment was not completed via Razorpay. Please try again.",
                )
            expected_sig = hmac.new(
                RAZORPAY_KEY_SECRET.encode("utf-8"),
                f"{rzp_oid}|{rzp_pid}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            if not safe_string_equals(expected_sig, rzp_sig):
                raise HTTPException(
                    status_code=400,
                    detail="Razorpay payment verification failed. Please contact support.",
                )
            razorpay_order_id = rzp_oid
            razorpay_payment_id = rzp_pid
        elif is_online:
            razorpay_order_id = f"order_{secrets.token_hex(6)}"
            razorpay_payment_id = (
                str(body.razorpayPaymentId)
                if body.razorpayPaymentId
                else f"pay_{secrets.token_hex(6)}"
            )

        order_number = f"GH-{now.year}-{1045 + int(order_count)}"

        order = Order(
            id=f"ord-{uuid.uuid4().hex[:8]}",
            order_number=order_number,
            user_id=str(session.get("sub")) if session and session.get("role") == "customer" else None,
            customer_name=customer_name,
            customer_email=customer_email,
            customer_phone=customer_phone,
            shipping_address=shipping_address,
            subtotal=Decimal(subtotal),
            coupon_code=coupon.code if (discount_amount > 0 and coupon) else None,
            discount_amount=Decimal(discount_amount),
            delivery_charge=Decimal(delivery_charge),
            total_amount=Decimal(total_amount),
            payment_method=payment_method,
            payment_status="paid" if is_online else "pending_cod",
            razorpay_order_id=razorpay_order_id,
            razorpay_payment_id=razorpay_payment_id,
            order_status="Placed",
            created_at=now,
            updated_at=now,
            items=[oi for oi, _, _ in verified_items],
        )
        db.add(order)
        db.commit()
        db.refresh(order)
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    owner_phone = WHATSAPP_OWNER_NUMBER or "owner_number_via_env"
    owner_log = await dispatch_whatsapp_notification(
        db=db,
        order=order,
        recipient_role="owner",
        recipient_phone=owner_phone,
        event_type="order_placed_owner_alert",
        message_body=(
            f"New Order {order.order_number} from {order.customer_name} ({order.customer_phone}). "
            f"Total: ₹{_inr(order.total_amount)} ({order.payment_method} · "
            f"{'Paid' if order.payment_status == 'paid' else 'COD'}). "
            f"Items: {len(order.items)}. Ship to: {order.shipping_address}"
        ),
    )
    customer_wa_text = build_customer_order_whatsapp_message(order, order.order_status)
    customer_log = await dispatch_whatsapp_notification(
        db=db,
        order=order,
        recipient_role="customer",
        recipient_phone=order.customer_phone,
        event_type="order_confirmed_customer",
        message_body=customer_wa_text,
    )

    owner_digits = _normalize_wa_phone(WHATSAPP_OWNER_NUMBER or "")
    owner_wa_url = ""
    if owner_digits:
        wa_items = "\n".join(
            f"- {i.product_name} ({i.variant_label}) x {i.quantity} = "
            f"{'FREE' if i.is_freebie else f'₹{_inr(i.line_total)}'}"
            for i in order.items
        )
        wa_text = (
            f"Hello GoldenHive Market!\n"
            f"Order ID: {order.order_number}\n"
            f"Name: {order.customer_name}\n"
            f"Phone: {order.customer_phone}\n"
            f"Address: {order.shipping_address}\n\n"
            f"Items:\n{wa_items}\n\n"
            f"Total: ₹{_inr(order.total_amount)} "
            f"({order.payment_method} · {'Paid' if order.payment_status == 'paid' else 'COD'})"
        )
        owner_wa_url = f"https://wa.me/{owner_digits}?text={quote(wa_text, safe='')}"

    customer_digits = _normalize_wa_phone(order.customer_phone)
    customer_wa_url = (
        f"https://wa.me/{customer_digits}?text={quote(customer_wa_text, safe='')}"
        if customer_digits
        else ""
    )

    return {
        "order": serialize_order(order),
        "notifications": {
            "owner": owner_log.delivery_mode,
            "customer": customer_log.delivery_mode,
            "ownerWhatsappUrl": owner_wa_url,
            "customerWhatsappUrl": customer_wa_url,
        },
    }


@app.post("/api/payments/razorpay/order")
async def create_razorpay_order(
    body: RazorpayCreateOrderRequest,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=400,
            detail="Razorpay keys are not configured on the server.",
        )
    if not body.items:
        raise HTTPException(status_code=400, detail="Your cart is empty.")

    session = verify_token(extract_bearer(authorization) or "")
    customer_order_count = 0
    customer_total_spent = 0
    if session:
        sub = str(session.get("sub") or "")
        email = str(session.get("email") or "").lower()
        hist_orders = db.scalars(
            select(Order).where(
                Order.order_status != "Cancelled",
                (Order.user_id == sub) | (func.lower(Order.customer_email) == email),
            )
        ).all()
        customer_order_count = len(hist_orders)
        customer_total_spent = sum(_inr(o.total_amount) for o in hist_orders)

    eligible_freebie = customer_order_count >= 3
    eligible_free_delivery = customer_total_spent >= 999 or (
        bool(body.applyFreeDeliveryPass) and eligible_freebie
    )

    subtotal = 0
    freebie_claimed = False
    for raw in body.items:
        qty = int(raw.quantity or 0)
        if not raw.productId or qty < 1 or qty > 50:
            raise HTTPException(status_code=400, detail="Invalid cart item quantity.")
        product = db.scalar(
            select(Product).where(Product.id == raw.productId, Product.is_active.is_(True))
        )
        if not product:
            raise HTTPException(
                status_code=400, detail="One or more products are no longer available."
            )
        variant = next(
            (v for v in product.variants if v.label == raw.variantLabel),
            product.variants[0] if product.variants else None,
        )
        available = int(variant.stock) if variant else int(product.stock)
        if qty > available:
            raise HTTPException(
                status_code=400,
                detail=f"Only {available} unit(s) left for {product.name} ({variant.label if variant else 'standard'}).",
            )
        grant_freebie = bool(raw.isFreebie) and not freebie_claimed and eligible_freebie and qty == 1
        if grant_freebie:
            freebie_claimed = True
        unit_price = 0 if grant_freebie else (_inr(variant.price) if variant else _inr(product.price))
        subtotal += unit_price * qty

    coupon_code = (body.couponCode or "").strip().upper()
    coupon = (
        db.scalar(
            select(Coupon).where(
                func.upper(Coupon.code) == coupon_code, Coupon.is_active.is_(True)
            )
        )
        if coupon_code
        else None
    )
    discount_amount = calculate_coupon_discount(subtotal, coupon)
    after_discount = max(0, subtotal - discount_amount)
    delivery_charge = (
        0
        if after_discount >= FREE_DELIVERY_THRESHOLD
        or (bool(body.applyFreeDeliveryPass) and eligible_free_delivery)
        else FLAT_DELIVERY_CHARGE
    )
    total_amount = after_discount + delivery_charge
    if total_amount < 1:
        raise HTTPException(status_code=400, detail="Order total must be at least ₹1 for online payment.")

    amount_paise = int(total_amount) * 100
    receipt = f"gh_{secrets.token_hex(6)}"

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.razorpay.com/v1/orders",
                auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
                json={
                    "amount": amount_paise,
                    "currency": "INR",
                    "receipt": receipt,
                },
            )
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Could not reach Razorpay. Check your internet connection and try again.",
        )

    if resp.status_code >= 400:
        err_msg = "Razorpay rejected the order request. Please check your Razorpay Key ID and Secret."
        try:
            payload = resp.json()
            desc = payload.get("error", {}).get("description")
            if isinstance(desc, str) and desc.strip():
                err_msg = f"Razorpay error: {desc.strip()}"
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=err_msg)

    rzp_order = resp.json()
    return {
        "orderId": rzp_order.get("id"),
        "amount": rzp_order.get("amount", amount_paise),
        "currency": rzp_order.get("currency", "INR"),
        "keyId": RAZORPAY_KEY_ID,
        "totalAmount": total_amount,
    }


@app.post("/api/payments/razorpay/verify")
def verify_razorpay(body: RazorpayVerifyRequest):
    if not RAZORPAY_KEY_SECRET:
        return {"verified": True, "mode": "sandbox_ready"}
    if not body.razorpay_order_id or not body.razorpay_payment_id or not body.razorpay_signature:
        return JSONResponse(
            status_code=400,
            content={"verified": False, "error": "Missing Razorpay verification fields."},
        )
    expected = hmac.new(
        RAZORPAY_KEY_SECRET.encode("utf-8"),
        f"{body.razorpay_order_id}|{body.razorpay_payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    valid = safe_string_equals(expected, body.razorpay_signature)
    return JSONResponse(
        status_code=200 if valid else 400,
        content={"verified": valid, "mode": "razorpay_live"},
    )


# ---- Owner / Admin Authentication ----
@app.get("/api/admin/status")
def admin_status(db: Session = Depends(get_db)):
    has_env = bool(ADMIN_PASSCODE)
    saved_hash = get_admin_password_hash(db)
    return {
        "needsSetup": (not has_env) and (not saved_hash),
        "envConfigured": has_env,
    }


@app.post("/api/admin/setup", status_code=201)
def admin_setup(body: AdminAuthRequest, db: Session = Depends(get_db)):
    if ADMIN_PASSCODE or get_admin_password_hash(db):
        raise HTTPException(status_code=409, detail="Admin access is already configured.")
    password = body.password or ""
    if len(password) < 8:
        raise HTTPException(
            status_code=400, detail="Choose an admin password of at least 8 characters."
        )
    db.add(AppSetting(key=ADMIN_HASH_KEY, value=hash_password(password)))
    db.commit()
    token = sign_token(
        sub="admin-owner",
        role="admin",
        email="owner@goldenhive.market",
        name="Store Owner",
    )
    return {"token": token}


@app.post("/api/admin/login")
def admin_login(body: AdminAuthRequest, db: Session = Depends(get_db)):
    password = body.password or ""
    authorized = False
    if ADMIN_PASSCODE:
        authorized = safe_string_equals(password, ADMIN_PASSCODE)
    else:
        saved_hash = get_admin_password_hash(db)
        if not saved_hash:
            raise HTTPException(
                status_code=400, detail="Please complete first-time owner setup first."
            )
        authorized = verify_password(password, saved_hash)

    if not authorized:
        raise HTTPException(status_code=401, detail="Incorrect owner password.")

    token = sign_token(
        sub="admin-owner",
        role="admin",
        email="owner@goldenhive.market",
        name="Store Owner",
    )
    return {"token": token}


# ---- Protected Admin Routes ----
@app.get("/api/admin/overview")
def admin_overview(
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    categories = sort_categories(list(db.scalars(select(Category)).all()))
    products = db.scalars(select(Product).order_by(desc(Product.created_at))).all()
    coupons = db.scalars(select(Coupon)).all()
    orders = db.scalars(select(Order).order_by(desc(Order.created_at))).all()
    users = db.scalars(select(User).where(User.role == "customer")).all()
    logs = db.scalars(
        select(WhatsAppNotification).order_by(desc(WhatsAppNotification.sent_at)).limit(200)
    ).all()

    customer_map: dict[str, dict[str, Any]] = {}
    for u in users:
        customer_map[u.email.lower()] = {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "phone": u.phone,
            "totalOrders": 0,
            "totalSpent": 0,
            "addresses": [serialize_address(a) for a in u.addresses],
        }

    for o in orders:
        key = o.customer_email.lower()
        existing = customer_map.get(key) or {
            "id": o.user_id or f"guest-{key}",
            "name": o.customer_name,
            "email": o.customer_email,
            "phone": o.customer_phone,
            "totalOrders": 0,
            "totalSpent": 0,
            "addresses": [],
        }
        existing["totalOrders"] += 1
        if o.order_status != "Cancelled":
            existing["totalSpent"] += _inr(o.total_amount)
        iso_dt = _iso(o.created_at)
        if not existing.get("lastOrderDate") or iso_dt > existing["lastOrderDate"]:
            existing["lastOrderDate"] = iso_dt
        customer_map[key] = existing

    customers = sorted(customer_map.values(), key=lambda c: c["totalSpent"], reverse=True)

    return {
        "categories": [serialize_category(c) for c in categories],
        "products": [serialize_product(p) for p in products],
        "coupons": [serialize_coupon(c, public_only=False) for c in coupons],
        "orders": [serialize_order(o) for o in orders],
        "customers": customers,
        "whatsappLogs": [serialize_whatsapp_log(l) for l in logs],
        "salesReport": build_sales_report(db),
    }


@app.post("/api/admin/products", status_code=201)
def admin_create_product(
    body: ProductCreateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    name = (body.name or "").strip()
    category = db.get(Category, body.categoryId) if body.categoryId else None
    price = float(body.price or 0)
    image_url = (body.imageUrl or (category.image_url if category else "")).strip()

    if not name or not category or price <= 0:
        raise HTTPException(
            status_code=400, detail="Valid name, category, and positive price are required."
        )
    if not is_valid_image_url(image_url):
        raise HTTPException(
            status_code=400,
            detail="Image must be an https URL, asset path, or PNG/JPG/WebP upload.",
        )

    orig_val = float(body.originalPrice) if body.originalPrice is not None else price
    safe_original = max(price, orig_val)
    discount_percent = (
        round(((safe_original - price) / safe_original) * 100) if safe_original > price else 0
    )
    stock = max(0, int(body.stock or 0))

    pid = f"prod-{uuid.uuid4().hex[:8]}"
    variants: list[ProductVariant] = []
    if body.variants:
        for idx, v in enumerate(body.variants):
            vp = max(1.0, float(v.price if v.price is not None else price))
            vo = max(vp, float(v.originalPrice if v.originalPrice is not None else safe_original))
            vs = max(0, int(v.stock if v.stock is not None else stock))
            variants.append(
                ProductVariant(
                    id=f"var-{pid}-{idx}",
                    label=(v.label or "Standard").strip(),
                    price=Decimal(round(vp)),
                    original_price=Decimal(round(vo)),
                    stock=vs,
                    sort_order=idx,
                )
            )
    else:
        variants.append(
            ProductVariant(
                id=f"var-{pid}-0",
                label=(body.unitLabel or "500 g").strip(),
                price=Decimal(round(price)),
                original_price=Decimal(round(safe_original)),
                stock=stock,
                sort_order=0,
            )
        )

    if body.benefits is not None:
        benefits = [str(b).strip() for b in body.benefits if str(b).strip()]
    else:
        benefits = [s.strip() for s in (body.benefitsText or "").splitlines() if s.strip()]

    now = datetime.now(timezone.utc)
    product = Product(
        id=pid,
        sku=(body.sku or f"GH-{secrets.token_hex(2).upper()}").strip(),
        category_id=category.id,
        name=name,
        description=(body.description or "").strip() or "Carefully sourced daily supermarket essential.",
        benefits=benefits or ["Freshly stocked & quality inspected"],
        image_url=image_url,
        price=Decimal(round(price)),
        original_price=Decimal(round(safe_original)),
        discount_percent=discount_percent,
        stock=sum(v.stock for v in variants),
        is_active=bool(body.isActive),
        featured=bool(body.featured),
        created_at=now,
        updated_at=now,
        variants=variants,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return {"product": serialize_product(product)}


@app.put("/api/admin/products/{product_id}")
def admin_update_product(
    product_id: str,
    body: ProductUpdateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if body.categoryId:
        cat = db.get(Category, body.categoryId)
        if cat:
            product.category_id = cat.id
            product.category = cat
    if body.name is not None and body.name.strip():
        product.name = body.name.strip()
    if body.description is not None:
        product.description = body.description.strip()
    if body.imageUrl is not None and body.imageUrl.strip():
        if not is_valid_image_url(body.imageUrl):
            raise HTTPException(status_code=400, detail="Invalid image URL or upload format.")
        product.image_url = body.imageUrl.strip()
    if body.benefits is not None:
        product.benefits = [str(b).strip() for b in body.benefits if str(b).strip()]
    if body.price is not None and body.price > 0:
        old_price = float(product.price)
        next_price = round(float(body.price))
        ratio = next_price / old_price if old_price > 0 else 1.0
        product.price = Decimal(next_price)
        for idx, v in enumerate(product.variants):
            if idx == 0:
                v.price = Decimal(next_price)
            else:
                v.price = Decimal(max(1, round(float(v.price) * ratio)))
    if body.originalPrice is not None:
        next_orig = round(float(body.originalPrice))
        if next_orig >= _inr(product.price):
            product.original_price = Decimal(next_orig)
            if product.variants:
                product.variants[0].original_price = Decimal(next_orig)
        else:
            product.original_price = product.price

    p_int = _inr(product.price)
    o_int = _inr(product.original_price)
    product.discount_percent = round(((o_int - p_int) / o_int) * 100) if o_int > p_int else 0

    if body.stock is not None:
        next_stock = max(0, int(body.stock))
        product.stock = next_stock
        if product.variants:
            n = len(product.variants)
            per, rem = divmod(next_stock, n)
            for v in product.variants:
                share = per + (1 if rem > 0 else 0)
                if rem > 0:
                    rem -= 1
                v.stock = share
    if body.isActive is not None:
        product.is_active = bool(body.isActive)
    if body.featured is not None:
        product.featured = bool(body.featured)

    product.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(product)
    return {"product": serialize_product(product)}


@app.delete("/api/admin/products/{product_id}")
def admin_delete_product(
    product_id: str,
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    db.delete(product)
    db.commit()
    return {"deleted": True}


@app.post("/api/admin/categories", status_code=201)
def admin_create_category(
    body: CategoryCreateRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    name = (body.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Category name is required.")
    raw_color = (body.shelfColor or "").strip()
    shelf_color = raw_color if HEX_COLOR_RE.match(raw_color) else "#FF6A1F"
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "aisle"

    count = db.scalar(select(func.count()).select_from(Category)) or 0
    first_cat = db.scalar(select(Category).limit(1))

    cat = Category(
        id=f"cat-{slug}-{secrets.token_hex(2)}",
        name=name,
        slug=slug if not db.scalar(select(Category).where(Category.slug == slug)) else f"{slug}-{secrets.token_hex(2)}",
        aisle_number=int(count) + 1,
        description=(body.description or "").strip() or f"{name} aisle essentials.",
        image_url=first_cat.image_url if first_cat else "",
        shelf_color=shelf_color,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return {"category": serialize_category(cat)}


@app.patch("/api/admin/orders/{order_id}/status")
async def admin_update_order_status(
    order_id: str,
    body: OrderStatusPatchRequest,
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    next_status = (body.status or "").strip()
    if next_status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid order status.")

    order.order_status = next_status
    order.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(order)

    event_slug = re.sub(r"\s+", "_", next_status.lower())
    customer_wa_text = build_customer_order_whatsapp_message(order, next_status)
    log = await dispatch_whatsapp_notification(
        db=db,
        order=order,
        recipient_role="customer",
        recipient_phone=order.customer_phone,
        event_type=f"order_status_{event_slug}",
        message_body=customer_wa_text,
    )
    customer_digits = _normalize_wa_phone(order.customer_phone)
    customer_wa_url = (
        f"https://wa.me/{customer_digits}?text={quote(customer_wa_text, safe='')}"
        if customer_digits
        else ""
    )
    return {
        "order": serialize_order(order),
        "whatsappLog": serialize_whatsapp_log(log),
        "customerWhatsappUrl": customer_wa_url,
    }


@app.get("/api/admin/reports/sales.csv")
def admin_sales_csv(
    _admin: dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    orders = db.scalars(select(Order).order_by(desc(Order.created_at))).all()
    headers = [
        "Order Number",
        "Date",
        "Customer Name",
        "Email",
        "Phone",
        "Address",
        "Items Count",
        "Subtotal (INR)",
        "Coupon",
        "Discount (INR)",
        "Delivery (INR)",
        "Total (INR)",
        "Payment Method",
        "Payment Status",
        "Order Status",
    ]
    rows = [
        [
            o.order_number,
            _iso(o.created_at)[:10],
            o.customer_name,
            o.customer_email,
            o.customer_phone,
            o.shipping_address,
            sum(int(i.quantity) for i in o.items),
            _inr(o.subtotal),
            o.coupon_code or "",
            _inr(o.discount_amount),
            _inr(o.delivery_charge),
            _inr(o.total_amount),
            o.payment_method,
            o.payment_status,
            o.order_status,
        ]
        for o in orders
    ]
    csv_lines = [",".join(escape_csv_cell(c) for c in row) for row in [headers, *rows]]
    csv_content = "\ufeff" + "\r\n".join(csv_lines)

    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="goldenhive-sales-report.csv"'},
    )


# ---- Production SPA Static Serving (when dist/ exists) ----
@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")
    if DIST_DIR.exists():
        dist_root = DIST_DIR.resolve()
        candidate = (dist_root / full_path).resolve()
        if (
            full_path
            and candidate.is_relative_to(dist_root)
            and candidate.is_file()
        ):
            return FileResponse(candidate)
        index_file = dist_root / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)
    raise HTTPException(
        status_code=404,
        detail="Frontend build not found. Run 'npm run build' or start Vite dev server.",
    )
