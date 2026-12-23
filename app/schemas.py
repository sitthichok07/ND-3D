"""Pydantic request and response schemas."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator


StockStatus = Literal["ready", "made_to_order", "out_of_stock", "hidden"]
ProductType = Literal["standard", "clicker_letters"]
ClickerStyle = Literal["", "linked", "single_base"]
OrderChannel = Literal["web", "facebook", "instagram", "line"]
OrderStatus = Literal["pending", "printing", "packed", "shipped", "cancelled"]


class LoginRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)


class ProductPayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    category: str = Field(default="ทั่วไป", min_length=1, max_length=80)
    price: float = Field(..., ge=0, le=1_000_000)
    product_type: ProductType = "standard"
    extra_letter_price: float = Field(default=10, ge=0, le=100_000)
    strap_price: float = Field(default=10, ge=0, le=100_000)
    material: str = Field(default="PLA+", max_length=80)
    colors: str = Field(default="ดำ, ขาว, ส้ม", max_length=240)
    dimensions: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=3000)
    stock_status: StockStatus = "ready"
    stock_qty: int = Field(default=10, ge=0, le=100_000)

    @field_validator("name", "category", "material", "colors", "dimensions", "description", mode="before")
    @classmethod
    def strip_strings(cls, v: object) -> str:
        return str(v or "").strip()


class ClickerKeyColorInput(BaseModel):
    letter: str = Field(default="", max_length=4)
    letter_color: str = Field(default="", max_length=60)
    cap_color: str = Field(default="", max_length=60)
    base_color: str = Field(default="", max_length=60)


class OrderItemInput(BaseModel):
    product_id: int
    selected_color: str = Field(default="", max_length=80)
    quantity: int = Field(..., ge=1, le=999)
    letters: str = Field(default="", max_length=20)
    clicker_style: ClickerStyle = ""
    add_strap: bool = False
    strap_color: str = Field(default="", max_length=60)
    single_base_color: str = Field(default="", max_length=80)
    key_colors: list[ClickerKeyColorInput] = Field(default_factory=list, max_length=12)


class CheckoutOrderCreate(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=120)
    customer_phone: str = Field(..., min_length=6, max_length=40)
    customer_contact: str = Field(default="", max_length=120)
    shipping_address: str = Field(..., min_length=1, max_length=600)
    slip_url: str = Field(..., min_length=5, max_length=300)
    note: str = Field(default="", max_length=1000)
    items: list[OrderItemInput] = Field(..., min_length=1)

    @field_validator("customer_name", "customer_phone", "customer_contact", "shipping_address", "slip_url", "note", mode="before")
    @classmethod
    def strip_text(cls, v: object) -> str:
        return str(v or "").strip()


class AdminManualItemInput(BaseModel):
    product_id: int | None = None
    product_name: str = Field(..., min_length=1, max_length=160)
    selected_color: str = Field(default="", max_length=80)
    custom_spec: str = Field(default="", max_length=300)
    unit_price: float = Field(..., ge=0, le=1_000_000)
    quantity: int = Field(..., ge=1, le=999)


class AdminOrderCreate(BaseModel):
    channel: OrderChannel = "line"
    customer_name: str = Field(..., min_length=1, max_length=120)
    customer_phone: str = Field(default="", max_length=40)
    customer_contact: str = Field(default="", max_length=120)
    shipping_address: str = Field(default="", max_length=600)
    slip_url: str = Field(default="", max_length=300)
    shipping_fee: float = Field(default=0, ge=0, le=50_000)
    status: OrderStatus = "printing"
    note: str = Field(default="", max_length=1000)
    items: list[AdminManualItemInput] = Field(..., min_length=1)


class OrderUpdatePayload(BaseModel):
    status: OrderStatus | None = None
    tracking_number: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=1000)


class ShopSettingsUpdate(BaseModel):
    shop_name: str = Field(..., min_length=1, max_length=120)
    tagline: str = Field(default="", max_length=240)
    announcement: str = Field(default="", max_length=300)
    promptpay_id: str = Field(default="", max_length=40)
    bank_name: str = Field(default="", max_length=80)
    bank_account_no: str = Field(default="", max_length=60)
    bank_account_name: str = Field(default="", max_length=120)
    shipping_fee: float = Field(default=50, ge=0, le=10_000)
    line_oa_id: str = Field(default="", max_length=80)
    facebook_url: str = Field(default="", max_length=300)
    instagram_url: str = Field(default="", max_length=300)
    telegram_bot_token: str = Field(default="", max_length=200)
    telegram_chat_id: str = Field(default="", max_length=80)
    default_theme: Literal["dark", "light"] = "dark"
    christmas_theme: bool = True
    new_admin_password: str = Field(default="", max_length=128)


class ThemeUpdatePayload(BaseModel):
    default_theme: Literal["dark", "light"] = "dark"


class ChristmasThemeUpdatePayload(BaseModel):
    christmas_theme: bool = True


class TelegramTestPayload(BaseModel):
    telegram_bot_token: str = Field(default="", max_length=200)
    telegram_chat_id: str = Field(default="", max_length=80)
