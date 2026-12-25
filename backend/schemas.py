"""Pydantic v2 request and response schemas matching camelCase JSON in src/types.ts & src/api.ts."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

UserRole = Literal["customer", "admin"]
OrderStatus = Literal["Placed", "Packed", "Out for Delivery", "Delivered", "Cancelled"]
PaymentMethod = Literal["UPI", "Google Pay", "Card", "Net Banking", "COD"]


class CamelModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ---- Request Schemas ----
class CouponValidateRequest(CamelModel):
    code: str = ""
    subtotal: float = 0


class RegisterRequest(CamelModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    password: str = ""


class LoginRequest(CamelModel):
    email: str = ""
    password: str = ""


class ProfileUpdateRequest(CamelModel):
    name: str = ""
    phone: str = ""


class AddressCreateRequest(CamelModel):
    label: str = "Home"
    recipientName: str = ""
    phone: str = ""
    street: str = ""
    city: str = ""
    state: str = ""
    postalCode: str = ""
    isDefault: bool = False


class OrderItemInput(CamelModel):
    productId: str = ""
    variantLabel: str = ""
    quantity: int = 0
    isFreebie: bool = False


class CreateOrderRequest(CamelModel):
    items: list[OrderItemInput] = Field(default_factory=list)
    customerName: str = ""
    customerEmail: str = ""
    customerPhone: str = ""
    shippingAddress: str = ""
    paymentMethod: str = "COD"
    couponCode: Optional[str] = ""
    applyFreeDeliveryPass: bool = False
    razorpayOrderId: Optional[str] = None
    razorpayPaymentId: Optional[str] = None
    razorpaySignature: Optional[str] = None


class RazorpayCreateOrderRequest(CamelModel):
    items: list[OrderItemInput] = Field(default_factory=list)
    couponCode: Optional[str] = ""
    applyFreeDeliveryPass: bool = False


class RazorpayVerifyRequest(CamelModel):
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    razorpay_signature: Optional[str] = None


class AdminAuthRequest(CamelModel):
    password: str = ""


class ProductVariantInput(CamelModel):
    label: str = "Standard"
    price: Optional[float] = None
    originalPrice: Optional[float] = None
    stock: Optional[int] = None


class ProductCreateRequest(CamelModel):
    sku: Optional[str] = None
    name: str = ""
    categoryId: str = ""
    description: str = ""
    benefits: Optional[list[str]] = None
    benefitsText: Optional[str] = ""
    imageUrl: Optional[str] = ""
    price: float = 0
    originalPrice: Optional[float] = None
    stock: int = 0
    unitLabel: Optional[str] = "500 g"
    variants: Optional[list[ProductVariantInput]] = None
    isActive: bool = True
    featured: bool = False


class ProductUpdateRequest(CamelModel):
    categoryId: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    imageUrl: Optional[str] = None
    benefits: Optional[list[str]] = None
    price: Optional[float] = None
    originalPrice: Optional[float] = None
    stock: Optional[int] = None
    isActive: Optional[bool] = None
    featured: Optional[bool] = None


class CategoryCreateRequest(CamelModel):
    name: str = ""
    description: str = ""
    shelfColor: Optional[str] = "#FF6A1F"


class OrderStatusPatchRequest(CamelModel):
    status: str = ""
