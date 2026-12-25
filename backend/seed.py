"""Idempotent seeder importing data/store.json into PostgreSQL via SQLAlchemy 2.0.

Usage (from project root in PowerShell):
    python -m backend.seed
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.config import STORE_JSON_PATH
from backend.database import Base, SessionLocal, engine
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


def parse_dt(raw: Any) -> datetime:
    if isinstance(raw, datetime):
        return raw if raw.tzinfo else raw.replace(tzinfo=timezone.utc)
    if isinstance(raw, str) and raw.strip():
        try:
            dt = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return datetime.now(timezone.utc)


def to_dec(val: Any, default: str = "0") -> Decimal:
    try:
        return Decimal(str(val if val is not None else default))
    except Exception:
        return Decimal(default)


def seed_from_store_json(db: Session) -> dict[str, int]:
    """Import existing JSON store data into PostgreSQL if corresponding tables are empty."""
    counts = {
        "settings": 0,
        "users": 0,
        "categories": 0,
        "products": 0,
        "coupons": 0,
        "orders": 0,
        "whatsapp_logs": 0,
    }

    if not STORE_JSON_PATH.exists():
        print(f"[seed] {STORE_JSON_PATH} not found — skipping import.")
        return counts

    data = json.loads(STORE_JSON_PATH.read_text(encoding="utf-8"))

    try:
        # 1. Admin password hash -> app_settings
        admin_hash = data.get("adminPasswordHash")
        if isinstance(admin_hash, str) and admin_hash.strip():
            existing_hash = db.get(AppSetting, "admin_password_hash")
            if existing_hash is None:
                db.add(AppSetting(key="admin_password_hash", value=admin_hash.strip()))
                counts["settings"] += 1

        # 2. Users + addresses
        if (db.scalar(select(func.count()).select_from(User)) or 0) == 0:
            for u in data.get("users", []):
                user = User(
                    id=str(u["id"]),
                    name=str(u.get("name", "")),
                    email=str(u["email"]).strip().lower(),
                    phone=str(u.get("phone", "Not provided")),
                    password_hash=str(u["passwordHash"]),
                    role=str(u.get("role", "customer")),
                    created_at=parse_dt(u.get("createdAt")),
                )
                for addr in u.get("addresses", []) or []:
                    user.addresses.append(
                        Address(
                            id=str(addr.get("id") or f"addr-{uuid.uuid4().hex[:8]}"),
                            label=str(addr.get("label", "Home")),
                            recipient_name=str(addr.get("recipientName", user.name)),
                            phone=str(addr.get("phone", user.phone)),
                            street=str(addr.get("street", "")),
                            city=str(addr.get("city", "")),
                            state=str(addr.get("state", "")),
                            postal_code=str(addr.get("postalCode", "")),
                            is_default=bool(addr.get("isDefault", False)),
                        )
                    )
                db.add(user)
                counts["users"] += 1
            db.flush()

        # 3. Categories
        if (db.scalar(select(func.count()).select_from(Category)) or 0) == 0:
            for c in data.get("categories", []):
                db.add(
                    Category(
                        id=str(c["id"]),
                        name=str(c["name"]),
                        slug=str(c["slug"]),
                        aisle_number=int(c.get("aisleNumber", 1)),
                        description=str(c.get("description", "")),
                        image_url=str(c.get("imageUrl", "")),
                        shelf_color=str(c.get("shelfColor", "#FF6A1F")),
                    )
                )
                counts["categories"] += 1
            db.flush()

        # 4. Products + product_variants
        if (db.scalar(select(func.count()).select_from(Product)) or 0) == 0:
            for p in data.get("products", []):
                product = Product(
                    id=str(p["id"]),
                    sku=str(p["sku"]),
                    category_id=str(p["categoryId"]),
                    name=str(p["name"]),
                    description=str(p.get("description", "")),
                    benefits=[str(b) for b in (p.get("benefits") or [])],
                    image_url=str(p.get("imageUrl", "")),
                    price=to_dec(p.get("price", 0)),
                    original_price=to_dec(p.get("originalPrice", p.get("price", 0))),
                    discount_percent=int(p.get("discountPercent", 0)),
                    stock=int(p.get("stock", 0)),
                    is_active=bool(p.get("isActive", True)),
                    featured=bool(p.get("featured", False)),
                    created_at=parse_dt(p.get("createdAt")),
                    updated_at=parse_dt(p.get("updatedAt")),
                )
                raw_variants = p.get("variants") or []
                for idx, v in enumerate(raw_variants):
                    product.variants.append(
                        ProductVariant(
                            id=f"var-{p['id']}-{idx}",
                            label=str(v.get("label", "Standard")),
                            price=to_dec(v.get("price", p.get("price", 0))),
                            original_price=to_dec(
                                v.get("originalPrice", p.get("originalPrice", 0))
                            ),
                            stock=int(v.get("stock", 0)),
                            sort_order=idx,
                        )
                    )
                db.add(product)
                counts["products"] += 1
            db.flush()

        # 5. Coupons
        if (db.scalar(select(func.count()).select_from(Coupon)) or 0) == 0:
            for cp in data.get("coupons", []):
                max_disc = cp.get("maxDiscount")
                db.add(
                    Coupon(
                        code=str(cp["code"]).strip().upper(),
                        description=str(cp.get("description", "")),
                        discount_type=str(cp.get("discountType", "flat")),
                        discount_value=to_dec(cp.get("discountValue", 0)),
                        min_order_amount=to_dec(cp.get("minOrderAmount", 0)),
                        max_discount=to_dec(max_disc) if max_disc is not None else None,
                        is_active=bool(cp.get("isActive", True)),
                    )
                )
                counts["coupons"] += 1
            db.flush()

        # 6. Orders + order_items
        existing_order_ids: set[str] = set()
        if (db.scalar(select(func.count()).select_from(Order)) or 0) == 0:
            existing_user_ids = {
                row[0] for row in db.execute(select(User.id)).all()
            }
            for o in data.get("orders", []):
                raw_uid = o.get("userId")
                safe_uid = str(raw_uid) if raw_uid and str(raw_uid) in existing_user_ids else None
                oid = str(o["id"])
                existing_order_ids.add(oid)
                order = Order(
                    id=oid,
                    order_number=str(o["orderNumber"]),
                    user_id=safe_uid,
                    customer_name=str(o.get("customerName", "")),
                    customer_email=str(o.get("customerEmail", "")).strip().lower(),
                    customer_phone=str(o.get("customerPhone", "")),
                    shipping_address=str(o.get("shippingAddress", "")),
                    subtotal=to_dec(o.get("subtotal", 0)),
                    coupon_code=str(o["couponCode"]) if o.get("couponCode") else None,
                    discount_amount=to_dec(o.get("discountAmount", 0)),
                    delivery_charge=to_dec(o.get("deliveryCharge", 0)),
                    total_amount=to_dec(o.get("totalAmount", 0)),
                    payment_method=str(o.get("paymentMethod", "COD")),
                    payment_status=str(o.get("paymentStatus", "pending_cod")),
                    razorpay_order_id=str(o["razorpayOrderId"]) if o.get("razorpayOrderId") else None,
                    razorpay_payment_id=str(o["razorpayPaymentId"]) if o.get("razorpayPaymentId") else None,
                    order_status=str(o.get("orderStatus", "Placed")),
                    created_at=parse_dt(o.get("createdAt")),
                    updated_at=parse_dt(o.get("updatedAt")),
                )
                for idx, item in enumerate(o.get("items", []) or []):
                    order.items.append(
                        OrderItem(
                            id=f"oi-{oid}-{idx}",
                            product_id=str(item.get("productId", "")),
                            product_name=str(item.get("productName", "")),
                            variant_label=str(item.get("variantLabel", "Standard")),
                            quantity=int(item.get("quantity", 1)),
                            unit_price=to_dec(item.get("unitPrice", 0)),
                            line_total=to_dec(item.get("lineTotal", 0)),
                            is_freebie=bool(item.get("isFreebie", False)),
                        )
                    )
                db.add(order)
                counts["orders"] += 1
            db.flush()
        else:
            existing_order_ids = {row[0] for row in db.execute(select(Order.id)).all()}

        # 7. WhatsApp notifications
        if (db.scalar(select(func.count()).select_from(WhatsAppNotification)) or 0) == 0:
            for log in data.get("whatsappLogs", []):
                oid = str(log.get("orderId", ""))
                if oid not in existing_order_ids:
                    continue
                db.add(
                    WhatsAppNotification(
                        id=str(log.get("id") or f"wa-{uuid.uuid4().hex[:8]}"),
                        order_id=oid,
                        order_number=str(log.get("orderNumber", "")),
                        recipient_role=str(log.get("recipientRole", "owner")),
                        recipient_phone=str(log.get("recipientPhone", "owner_number_via_env")),
                        event_type=str(log.get("eventType", "notification")),
                        message_body=str(log.get("messageBody", "")),
                        delivery_mode=str(log.get("deliveryMode", "queued_local_log")),
                        sent_at=parse_dt(log.get("sentAt")),
                    )
                )
                counts["whatsapp_logs"] += 1

        db.commit()
    except Exception:
        db.rollback()
        raise

    return counts


def main() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        counts = seed_from_store_json(db)
    print(f"[seed] Complete: {counts}")


if __name__ == "__main__":
    main()
