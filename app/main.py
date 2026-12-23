"""FastAPI server for N3D Print & Design storefront and unified admin desk."""

from __future__ import annotations

import io
import json
import os
import re
import secrets
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps

from app.auth import (
    SESSION_COOKIE_NAME,
    create_session_token,
    get_app_secret,
    hash_password,
    require_admin,
    verify_password,
)
from app.database import (
    BASE_DIR,
    ensure_dirs,
    generate_next_order_code,
    get_conn,
    get_settings_dict,
    get_uploads_dir,
    init_db,
    serialize_order,
    serialize_product,
)
from app.notifications import send_telegram_notification
from app.promptpay import generate_promptpay_qr_data_uri
from app.schemas import (
    AdminOrderCreate,
    CheckoutOrderCreate,
    ChristmasThemeUpdatePayload,
    LoginRequest,
    OrderUpdatePayload,
    ProductPayload,
    ShopSettingsUpdate,
    TelegramTestPayload,
    ThemeUpdatePayload,
)

load_dotenv(BASE_DIR / ".env")

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_UPLOAD_FOLDERS = {"products", "slips", "store"}

STATUS_LABELS_TH = {
    "pending": "รอตรวจสอบสลิป",
    "printing": "กำลังปริ้น 3D",
    "packed": "แพ็คสินค้าแล้ว",
    "shipped": "จัดส่งแล้ว",
    "cancelled": "ยกเลิก",
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_dirs()
    init_db()
    yield


app = FastAPI(title="N3D Print & Design", lifespan=lifespan)

STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _save_uploaded_image(raw_bytes: bytes, folder: str, max_dim: int = 1600) -> str:
    if folder not in ALLOWED_UPLOAD_FOLDERS:
        raise HTTPException(status_code=400, detail="Invalid upload folder")
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="ไม่พบข้อมูลไฟล์รูปภาพ")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="ไฟล์รูปภาพมีขนาดใหญ่เกิน 10 MB")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGBA" if "transparency" in img.info else "RGB")
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

            filename = f"{secrets.token_hex(12)}.webp"
            dest = get_uploads_dir() / folder / filename
            dest.parent.mkdir(parents=True, exist_ok=True)
            img.save(str(dest), format="WEBP", quality=88, method=6)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="ไฟล์ที่อัปโหลดไม่ใช่รูปภาพที่รองรับ (PNG / JPG / WEBP)") from exc

    return f"/uploads/{folder}/{filename}"


def _delete_upload_file(url: str) -> None:
    if not url or not url.startswith("/uploads/"):
        return
    parts = url.removeprefix("/uploads/").split("/", 1)
    if len(parts) != 2:
        return
    folder, filename = parts
    if folder not in ALLOWED_UPLOAD_FOLDERS:
        return
    safe_name = Path(filename).name
    target = get_uploads_dir() / folder / safe_name
    if target.is_file():
        target.unlink(missing_ok=True)


def _format_line_oa_id(raw_id: str) -> str:
    cleaned = (raw_id or "").strip()
    if not cleaned:
        return ""
    if cleaned.startswith("http://") or cleaned.startswith("https://"):
        return cleaned
    return cleaned if cleaned.startswith("@") else f"@{cleaned}"


def _build_order_summary_text(order: dict) -> str:
    lines = [
        "📦 สรุปออเดอร์ N3D Print & Design",
        f"รหัสออเดอร์: {order['order_code']}",
        f"สถานะ: {STATUS_LABELS_TH.get(order['status'], order['status'])}",
        "--- รายการสินค้า ---",
    ]
    for idx, item in enumerate(order["items"], start=1):
        color_txt = f" (สี: {item['selected_color']})" if item.get("selected_color") else ""
        spec_txt = f" [{item['custom_spec']}]" if item.get("custom_spec") else ""
        line_total = float(item["unit_price"]) * int(item["quantity"])
        lines.append(
            f"{idx}. {item['product_name']}{color_txt}{spec_txt} x{item['quantity']} = ฿{line_total:,.0f}"
        )
    lines.extend(
        [
            "-------------------",
            f"ค่าจัดส่ง: ฿{float(order['shipping_fee']):,.0f}",
            f"ยอดโอนทั้งหมด: ฿{float(order['total_amount']):,.0f} (แนบสลิปบนเว็บแล้ว)",
            f"ผู้สั่ง: {order['customer_name']} | โทร: {order['customer_phone']}",
        ]
    )
    if order.get("customer_contact"):
        lines.append(f"ช่องทางติดต่อ: {order['customer_contact']}")
    lines.append(f"ที่อยู่จัดส่ง: {order['shipping_address']}")
    if order.get("note"):
        lines.append(f"หมายเหตุ: {order['note']}")
    return "\n".join(lines)


def _build_line_oa_url(line_oa_id: str, summary_text: str) -> str:
    formatted = _format_line_oa_id(line_oa_id)
    if not formatted:
        return ""
    if formatted.startswith("http://") or formatted.startswith("https://"):
        return formatted
    return f"https://line.me/R/oaMessage/{quote(formatted)}/?{quote(summary_text)}"


def _normalize_theme(raw: str | None) -> str:
    return "light" if (raw or "").strip().lower() == "light" else "dark"


def _normalize_bool_setting(raw: str | None, default: bool = True) -> bool:
    if raw is None or raw == "":
        return default
    return str(raw).strip().lower() in {"1", "true", "on", "yes"}


def _public_shop_payload(settings: dict[str, str]) -> dict:
    return {
        "shop_name": settings.get("shop_name", "N3D — Print & Design"),
        "tagline": settings.get("tagline", ""),
        "announcement": settings.get("announcement", ""),
        "promptpay_id": settings.get("promptpay_id", ""),
        "bank_name": settings.get("bank_name", ""),
        "bank_account_no": settings.get("bank_account_no", ""),
        "bank_account_name": settings.get("bank_account_name", ""),
        "qr_image_url": settings.get("qr_image_url", ""),
        "shipping_fee": float(settings.get("shipping_fee") or 0),
        "line_oa_id": _format_line_oa_id(settings.get("line_oa_id", "")),
        "facebook_url": settings.get("facebook_url", ""),
        "instagram_url": settings.get("instagram_url", ""),
        "default_theme": _normalize_theme(settings.get("default_theme")),
        "christmas_theme": _normalize_bool_setting(settings.get("christmas_theme"), default=True),
    }


def _get_admin_secret(conn) -> str:
    row = conn.execute("SELECT value FROM settings WHERE key = 'app_secret'").fetchone()
    return row["value"] if row else ""


def _asset_version(rel_path: str) -> str:
    target = STATIC_DIR / rel_path
    try:
        return str(int(target.stat().st_mtime))
    except OSError:
        return "1"


def _render_html_with_theme(template_name: str) -> HTMLResponse:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT key, value FROM settings WHERE key IN ('default_theme', 'christmas_theme')"
        ).fetchall()
        vals = {r["key"]: r["value"] for r in rows}
        theme = _normalize_theme(vals.get("default_theme"))
        christmas = _normalize_bool_setting(vals.get("christmas_theme"), default=True)
    html = (TEMPLATES_DIR / template_name).read_text(encoding="utf-8")
    xmas_attr = "on" if christmas else "off"
    html = html.replace(
        '<html lang="th">',
        f'<html lang="th" data-theme="{theme}" data-christmas="{xmas_attr}">',
        1,
    )
    html = html.replace(
        "/static/css/styles.css",
        f"/static/css/styles.css?v={_asset_version('css/styles.css')}",
    )
    html = html.replace(
        "/static/js/storefront.js",
        f"/static/js/storefront.js?v={_asset_version('js/storefront.js')}",
    )
    html = html.replace(
        "/static/js/clicker3d.js",
        f"/static/js/clicker3d.js?v={_asset_version('js/clicker3d.js')}",
    )
    html = html.replace(
        "/static/js/admin.js",
        f"/static/js/admin.js?v={_asset_version('js/admin.js')}",
    )
    return HTMLResponse(html, headers={"Cache-Control": "no-store"})


# ---------------------------------------------------------------------------
# HTML Pages & Safe Upload Serving
# ---------------------------------------------------------------------------

@app.get("/", response_class=HTMLResponse)
def storefront_page() -> HTMLResponse:
    return _render_html_with_theme("index.html")


@app.get("/admin", response_class=HTMLResponse)
def admin_page() -> HTMLResponse:
    return _render_html_with_theme("admin.html")


@app.get("/api/xmas-audio")
def serve_xmas_audio():
    audio_dir = STATIC_DIR / "audio"
    if audio_dir.is_dir():
        for ext in ("*.m4a", "*.mp3", "*.mp4", "*.wav", "*.ogg"):
            files = sorted(audio_dir.glob(ext))
            if files:
                return FileResponse(str(files[0]), headers={"Cache-Control": "public, max-age=3600"})
    raise HTTPException(status_code=404, detail="No Christmas audio file")


@app.get("/uploads/{folder}/{filename}")
def serve_upload(folder: str, filename: str):
    if folder not in ALLOWED_UPLOAD_FOLDERS:
        raise HTTPException(status_code=404, detail="Not found")
    safe_name = Path(filename).name
    target = get_uploads_dir() / folder / safe_name
    if not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(target), headers={"Cache-Control": "public, max-age=86400"})


# ---------------------------------------------------------------------------
# Public Storefront APIs
# ---------------------------------------------------------------------------

@app.get("/api/shop")
def api_get_shop() -> dict:
    with get_conn() as conn:
        settings = get_settings_dict(conn)
        return _public_shop_payload(settings)


@app.get("/api/promptpay-qr")
def api_promptpay_qr(amount: float = Query(..., ge=0, le=1_000_000)) -> dict:
    with get_conn() as conn:
        settings = get_settings_dict(conn)
        promptpay_id = settings.get("promptpay_id", "").strip()
        qr_image_url = settings.get("qr_image_url", "").strip()

    if promptpay_id:
        try:
            qr_data = generate_promptpay_qr_data_uri(promptpay_id, amount)
            return {
                "mode": "promptpay",
                "promptpay_id": promptpay_id,
                "amount": round(amount, 2),
                "qr_data_uri": qr_data["qr_data_uri"],
                "payload": qr_data["payload"],
                "fallback_qr_url": qr_image_url,
            }
        except ValueError:
            pass

    if qr_image_url:
        return {
            "mode": "uploaded_qr",
            "promptpay_id": promptpay_id,
            "amount": round(amount, 2),
            "qr_data_uri": qr_image_url,
            "payload": "",
            "fallback_qr_url": qr_image_url,
        }

    return {
        "mode": "bank_only",
        "promptpay_id": "",
        "amount": round(amount, 2),
        "qr_data_uri": "",
        "payload": "",
        "fallback_qr_url": "",
    }


@app.get("/api/products")
def api_list_products(
    category: str = Query(default=""),
    q: str = Query(default=""),
) -> dict:
    with get_conn() as conn:
        sql = "SELECT * FROM products WHERE stock_status != 'hidden'"
        params: list[str] = []
        if category and category != "ทั้งหมด":
            sql += " AND category = ?"
            params.append(category)
        if q.strip():
            like_q = f"%{q.strip()}%"
            sql += " AND (name LIKE ? OR description LIKE ? OR material LIKE ? OR category LIKE ?)"
            params.extend([like_q, like_q, like_q, like_q])
        sql += " ORDER BY id DESC"

        rows = conn.execute(sql, params).fetchall()
        products = [serialize_product(conn, r) for r in rows]

        cat_rows = conn.execute(
            "SELECT DISTINCT category FROM products WHERE stock_status != 'hidden' ORDER BY category ASC"
        ).fetchall()
        categories = [r["category"] for r in cat_rows]

    return {"products": products, "categories": categories}


@app.post("/api/uploads/slip")
async def api_upload_slip(request: Request) -> dict:
    raw_bytes = await request.body()
    slip_url = _save_uploaded_image(raw_bytes, folder="slips", max_dim=1400)
    return {"slip_url": slip_url}


CLICKER_STYLE_LABELS = {
    "linked": "ชื่อต่อกันฐานจีบทีละตัว",
    "single_base": "หลายปุ่ม + ฐานชื่อบนฐานเดียว",
}


def _resolve_order_item_pricing(product, item) -> tuple[float, str, str]:
    if product["product_type"] == "clicker_letters":
        raw_chars = [
            ch.upper() if ("a" <= ch <= "z" or "A" <= ch <= "Z") else ch
            for ch in (item.letters or "")
            if not ch.isspace() and ord(ch) >= 32
        ]
        # Keep A-Z and non-ASCII emoji/symbol code points; drop ASCII punctuation/digits
        chars = [ch for ch in raw_chars if ("A" <= ch <= "Z") or ord(ch) > 127]
        letters = "".join(chars[:12])
        if not chars or len(chars) > 12:
            raise HTTPException(
                status_code=400,
                detail=f"กรุณาระบุตัวอักษรหรืออีโมจิ (1-12 ปุ่ม) สำหรับสินค้า {product['name']}",
            )
        if item.clicker_style not in CLICKER_STYLE_LABELS:
            raise HTTPException(
                status_code=400,
                detail=f"กรุณาเลือกแบบฐานคิกเกอร์สำหรับสินค้า {product['name']}",
            )
        first_price = float(product["price"])
        extra_price = float(product["extra_letter_price"])
        strap_fee = float(product["strap_price"]) if item.add_strap else 0.0
        unit_price = first_price + (len(chars) - 1) * extra_price + strap_fee
        strap_color_txt = f" สี{item.strap_color}" if item.strap_color else ""
        strap_txt = f" | เพิ่มเชือก{strap_color_txt} (+฿{strap_fee:,.0f})" if item.add_strap else " | ไม่เพิ่มเชือก"
        style_label = CLICKER_STYLE_LABELS[item.clicker_style]
        if item.clicker_style == "single_base" and item.single_base_color:
            style_label = f"{style_label} (ฐานล่าง: {item.single_base_color})"

        color_detail_parts = []
        key_specs_data = []
        for idx, ch in enumerate(chars):
            kc = item.key_colors[idx] if idx < len(item.key_colors) else None
            lc = (kc.letter_color if kc else "") or "ดำ"
            cc = (kc.cap_color if kc else "") or "ขาว"
            bc = (kc.base_color if kc else "") or (item.single_base_color or "แดง")
            key_specs_data.append({
                "letter": ch,
                "letter_color": lc,
                "cap_color": cc,
                "base_color": bc,
            })
            if kc:
                if item.clicker_style == "linked":
                    color_detail_parts.append(
                        f"{idx + 1}.{ch}(อักษร:{kc.letter_color or '-'}/บน:{kc.cap_color or '-'}/ล่าง:{kc.base_color or '-'})"
                    )
                else:
                    color_detail_parts.append(
                        f"{idx + 1}.{ch}(อักษร:{kc.letter_color or '-'}/บน:{kc.cap_color or '-'})"
                    )

        color_detail_txt = f" | สีทีละตัว: {', '.join(color_detail_parts)}" if color_detail_parts else ""
        custom_spec = (
            f"อักษร: {letters} ({len(chars)} ปุ่ม) | แบบ: {style_label}{strap_txt}{color_detail_txt}"
        )
        custom_data = json.dumps(
            {
                "letters": letters,
                "style": item.clicker_style,
                "addStrap": bool(item.add_strap),
                "strapColor": item.strap_color or "ดำ",
                "singleBaseColor": item.single_base_color or "แดง",
                "keySpecs": key_specs_data,
            },
            ensure_ascii=False,
        )
        return unit_price, custom_spec, custom_data
    return float(product["price"]), "", ""


@app.post("/api/orders", status_code=201)
def api_create_order(payload: CheckoutOrderCreate, background_tasks: BackgroundTasks) -> dict:
    # Enforce uploaded slip exists inside uploads/slips
    if not payload.slip_url.startswith("/uploads/slips/"):
        raise HTTPException(status_code=400, detail="กรุณาแนบรูปสลิปโอนเงินก่อนยืนยันคำสั่งซื้อ")
    slip_name = Path(payload.slip_url.removeprefix("/uploads/slips/")).name
    if not (get_uploads_dir() / "slips" / slip_name).is_file():
        raise HTTPException(status_code=400, detail="ไม่พบไฟล์สลิปที่อัปโหลด กรุณาอัปโหลดใหม่อีกครั้ง")

    with get_conn() as conn:
        settings = get_settings_dict(conn)
        shipping_fee = float(settings.get("shipping_fee") or 0)
        subtotal = 0.0
        resolved_items: list[dict] = []

        for item in payload.items:
            product = conn.execute(
                "SELECT * FROM products WHERE id = ?", (item.product_id,)
            ).fetchone()
            if not product or product["stock_status"] in ("hidden", "out_of_stock"):
                raise HTTPException(
                    status_code=400,
                    detail="มีสินค้าในตะกร้าที่ไม่พร้อมจำหน่าย กรุณาตรวจสอบตะกร้าอีกครั้ง",
                )
            unit_price, custom_spec, custom_data = _resolve_order_item_pricing(product, item)
            subtotal += unit_price * item.quantity
            resolved_items.append(
                {
                    "product_id": product["id"],
                    "product_name": product["name"],
                    "selected_color": item.selected_color,
                    "custom_spec": custom_spec,
                    "custom_data": custom_data,
                    "unit_price": unit_price,
                    "quantity": item.quantity,
                }
            )

        total_amount = subtotal + shipping_fee
        order_code = generate_next_order_code(conn)
        now = _now_iso()

        cur = conn.execute(
            """
            INSERT INTO orders (
                order_code, channel, customer_name, customer_phone, customer_contact,
                shipping_address, payment_method, slip_url, subtotal, shipping_fee,
                total_amount, status, tracking_number, note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_code,
                "web",
                payload.customer_name,
                payload.customer_phone,
                payload.customer_contact,
                payload.shipping_address,
                "promptpay_slip",
                f"/uploads/slips/{slip_name}",
                subtotal,
                shipping_fee,
                total_amount,
                "pending",
                "",
                payload.note,
                now,
            ),
        )
        order_id = cur.lastrowid

        for r_item in resolved_items:
            conn.execute(
                """
                INSERT INTO order_items (
                    order_id, product_id, product_name, selected_color, custom_spec, custom_data, unit_price, quantity
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    order_id,
                    r_item["product_id"],
                    r_item["product_name"],
                    r_item["selected_color"],
                    r_item["custom_spec"],
                    r_item["custom_data"],
                    r_item["unit_price"],
                    r_item["quantity"],
                ),
            )

        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        order = serialize_order(conn, row)
        summary_text = _build_order_summary_text(order)
        line_oa_url = _build_line_oa_url(settings.get("line_oa_id", ""), summary_text)

        tg_token = settings.get("telegram_bot_token", "").strip()
        tg_chat = settings.get("telegram_chat_id", "").strip()
        if tg_token and tg_chat:
            slip_file = get_uploads_dir() / "slips" / slip_name
            background_tasks.add_task(
                send_telegram_notification,
                tg_token,
                tg_chat,
                f"🔔 มีออเดอร์ใหม่เข้ามา!\n\n{summary_text}",
                slip_file,
            )

    return {
        "order": order,
        "summary_text": summary_text,
        "line_oa_url": line_oa_url,
    }


@app.get("/api/orders/track")
def api_track_orders(q: str = Query(..., min_length=3, max_length=60)) -> dict:
    keyword = q.strip()
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT * FROM orders
            WHERE UPPER(order_code) = UPPER(?) OR customer_phone = ?
            ORDER BY id DESC
            LIMIT 10
            """,
            (keyword, keyword),
        ).fetchall()

        results = []
        for row in rows:
            order = serialize_order(conn, row)
            results.append(
                {
                    "order_code": order["order_code"],
                    "channel": order["channel"],
                    "customer_name": order["customer_name"],
                    "status": order["status"],
                    "status_label": STATUS_LABELS_TH.get(order["status"], order["status"]),
                    "tracking_number": order["tracking_number"],
                    "total_amount": order["total_amount"],
                    "created_at": order["created_at"],
                    "items": order["items"],
                }
            )
    return {"orders": results}


# ---------------------------------------------------------------------------
# Admin Auth & Management APIs
# ---------------------------------------------------------------------------

@app.post("/api/admin/login")
def api_admin_login(payload: LoginRequest, response: Response) -> dict:
    with get_conn() as conn:
        settings = get_settings_dict(conn)
        stored_hash = settings.get("admin_password_hash", "")
        if not verify_password(payload.password, stored_hash):
            raise HTTPException(status_code=401, detail="รหัสผ่านแอดมินไม่ถูกต้อง")
        token = create_session_token(get_app_secret(settings.get("app_secret")))

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        max_age=60 * 60 * 24 * 7,
        path="/",
    )
    return {"ok": True}


@app.post("/api/admin/logout")
def api_admin_logout(response: Response) -> dict:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@app.get("/api/admin/me")
def api_admin_me(request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
    return {"authenticated": True}


@app.get("/api/admin/products")
def api_admin_list_products(request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        rows = conn.execute("SELECT * FROM products ORDER BY id DESC").fetchall()
        products = [serialize_product(conn, r) for r in rows]
    return {"products": products}


@app.post("/api/admin/products", status_code=201)
def api_admin_create_product(payload: ProductPayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        now = _now_iso()
        cur = conn.execute(
            """
            INSERT INTO products (
                name, category, price, product_type, extra_letter_price, strap_price,
                material, colors, dimensions, description, stock_status, stock_qty, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.name,
                payload.category,
                payload.price,
                payload.product_type,
                payload.extra_letter_price,
                payload.strap_price,
                payload.material,
                payload.colors,
                payload.dimensions,
                payload.description,
                payload.stock_status,
                payload.stock_qty,
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM products WHERE id = ?", (cur.lastrowid,)).fetchone()
        return {"product": serialize_product(conn, row)}


@app.put("/api/admin/products/{product_id}")
def api_admin_update_product(product_id: int, payload: ProductPayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบสินค้านี้")
        conn.execute(
            """
            UPDATE products
            SET name = ?, category = ?, price = ?, product_type = ?, extra_letter_price = ?, strap_price = ?,
                material = ?, colors = ?, dimensions = ?, description = ?, stock_status = ?, stock_qty = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                payload.name,
                payload.category,
                payload.price,
                payload.product_type,
                payload.extra_letter_price,
                payload.strap_price,
                payload.material,
                payload.colors,
                payload.dimensions,
                payload.description,
                payload.stock_status,
                payload.stock_qty,
                _now_iso(),
                product_id,
            ),
        )
        row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
        return {"product": serialize_product(conn, row)}


@app.delete("/api/admin/products/{product_id}")
def api_admin_delete_product(product_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบสินค้านี้")
        imgs = conn.execute(
            "SELECT image_url FROM product_images WHERE product_id = ?", (product_id,)
        ).fetchall()
        conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
    for img in imgs:
        _delete_upload_file(img["image_url"])
    return {"ok": True}


@app.post("/api/admin/products/{product_id}/images", status_code=201)
async def api_admin_upload_product_image(product_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบสินค้านี้")

    raw_bytes = await request.body()
    image_url = _save_uploaded_image(raw_bytes, folder="products", max_dim=1600)

    with get_conn() as conn:
        count_row = conn.execute(
            "SELECT COUNT(*) AS c, COALESCE(MAX(sort_order), -1) AS max_order FROM product_images WHERE product_id = ?",
            (product_id,),
        ).fetchone()
        is_cover = 1 if count_row["c"] == 0 else 0
        sort_order = int(count_row["max_order"]) + 1
        conn.execute(
            """
            INSERT INTO product_images (product_id, image_url, is_cover, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (product_id, image_url, is_cover, sort_order, _now_iso()),
        )
        row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
        return {"product": serialize_product(conn, row)}


@app.put("/api/admin/products/{product_id}/images/{image_id}/cover")
def api_admin_set_cover_image(product_id: int, image_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        img = conn.execute(
            "SELECT id FROM product_images WHERE id = ? AND product_id = ?",
            (image_id, product_id),
        ).fetchone()
        if not img:
            raise HTTPException(status_code=404, detail="ไม่พบรูปภาพนี้")
        conn.execute("UPDATE product_images SET is_cover = 0 WHERE product_id = ?", (product_id,))
        conn.execute("UPDATE product_images SET is_cover = 1 WHERE id = ?", (image_id,))
        row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
        return {"product": serialize_product(conn, row)}


@app.delete("/api/admin/products/{product_id}/images/{image_id}")
def api_admin_delete_product_image(product_id: int, image_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        img = conn.execute(
            "SELECT id, image_url, is_cover FROM product_images WHERE id = ? AND product_id = ?",
            (image_id, product_id),
        ).fetchone()
        if not img:
            raise HTTPException(status_code=404, detail="ไม่พบรูปภาพนี้")
        conn.execute("DELETE FROM product_images WHERE id = ?", (image_id,))
        if img["is_cover"]:
            next_img = conn.execute(
                "SELECT id FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC LIMIT 1",
                (product_id,),
            ).fetchone()
            if next_img:
                conn.execute("UPDATE product_images SET is_cover = 1 WHERE id = ?", (next_img["id"],))
        row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
        product_data = serialize_product(conn, row)
    _delete_upload_file(img["image_url"])
    return {"product": product_data}


@app.get("/api/admin/orders")
def api_admin_list_orders(
    request: Request,
    status: str = Query(default=""),
    channel: str = Query(default=""),
) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        sql = "SELECT * FROM orders WHERE 1=1"
        params: list[str] = []
        if status:
            sql += " AND status = ?"
            params.append(status)
        if channel:
            sql += " AND channel = ?"
            params.append(channel)
        sql += " ORDER BY id DESC"
        rows = conn.execute(sql, params).fetchall()
        orders = [serialize_order(conn, r) for r in rows]

        stats_rows = conn.execute(
            "SELECT status, COUNT(*) AS cnt FROM orders GROUP BY status"
        ).fetchall()
        stats = {r["status"]: r["cnt"] for r in stats_rows}

    return {"orders": orders, "stats": stats}


@app.post("/api/admin/orders", status_code=201)
def api_admin_create_manual_order(payload: AdminOrderCreate, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        subtotal = sum(item.unit_price * item.quantity for item in payload.items)
        total_amount = subtotal + payload.shipping_fee
        order_code = generate_next_order_code(conn)
        now = _now_iso()

        cur = conn.execute(
            """
            INSERT INTO orders (
                order_code, channel, customer_name, customer_phone, customer_contact,
                shipping_address, payment_method, slip_url, subtotal, shipping_fee,
                total_amount, status, tracking_number, note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_code,
                payload.channel,
                payload.customer_name,
                payload.customer_phone,
                payload.customer_contact,
                payload.shipping_address,
                "manual_chat",
                payload.slip_url,
                subtotal,
                payload.shipping_fee,
                total_amount,
                payload.status,
                "",
                payload.note,
                now,
            ),
        )
        order_id = cur.lastrowid
        for item in payload.items:
            conn.execute(
                """
                INSERT INTO order_items (
                    order_id, product_id, product_name, selected_color, custom_spec, unit_price, quantity
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    order_id,
                    item.product_id,
                    item.product_name,
                    item.selected_color,
                    item.custom_spec,
                    item.unit_price,
                    item.quantity,
                ),
            )
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return {"order": serialize_order(conn, row)}


@app.delete("/api/admin/orders/{order_id}")
def api_admin_delete_order(order_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT id FROM orders WHERE id = ?", (order_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบออเดอร์นี้")
        conn.execute("DELETE FROM orders WHERE id = ?", (order_id,))
        return {"deleted": True, "id": order_id}


@app.patch("/api/admin/orders/{order_id}")
def api_admin_update_order(order_id: int, payload: OrderUpdatePayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบออเดอร์นี้")

        new_status = payload.status if payload.status is not None else existing["status"]
        new_tracking = (
            payload.tracking_number.strip()
            if payload.tracking_number is not None
            else existing["tracking_number"]
        )
        new_note = payload.note.strip() if payload.note is not None else existing["note"]

        conn.execute(
            """
            UPDATE orders
            SET status = ?, tracking_number = ?, note = ?
            WHERE id = ?
            """,
            (new_status, new_tracking, new_note, order_id),
        )
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return {"order": serialize_order(conn, row)}


@app.delete("/api/admin/orders/{order_id}")
def api_admin_delete_order(order_id: int, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        existing = conn.execute("SELECT id FROM orders WHERE id = ?", (order_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="ไม่พบออเดอร์นี้")
        conn.execute("DELETE FROM orders WHERE id = ?", (order_id,))
        return {"deleted": True, "id": order_id}


@app.get("/api/admin/settings")
def api_admin_get_settings(request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        settings = get_settings_dict(conn)
        payload = _public_shop_payload(settings)
        payload["telegram_bot_token"] = settings.get("telegram_bot_token", "")
        payload["telegram_chat_id"] = settings.get("telegram_chat_id", "")
        return {"settings": payload}


@app.put("/api/admin/settings")
def api_admin_update_settings(payload: ShopSettingsUpdate, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        updates = {
            "shop_name": payload.shop_name.strip(),
            "tagline": payload.tagline.strip(),
            "announcement": payload.announcement.strip(),
            "promptpay_id": payload.promptpay_id.strip(),
            "bank_name": payload.bank_name.strip(),
            "bank_account_no": payload.bank_account_no.strip(),
            "bank_account_name": payload.bank_account_name.strip(),
            "shipping_fee": str(payload.shipping_fee),
            "line_oa_id": payload.line_oa_id.strip(),
            "facebook_url": payload.facebook_url.strip(),
            "instagram_url": payload.instagram_url.strip(),
            "telegram_bot_token": payload.telegram_bot_token.strip(),
            "telegram_chat_id": payload.telegram_chat_id.strip(),
            "default_theme": _normalize_theme(payload.default_theme),
            "christmas_theme": "1" if payload.christmas_theme else "0",
        }
        if payload.new_admin_password.strip():
            if len(payload.new_admin_password.strip()) < 4:
                raise HTTPException(status_code=400, detail="รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร")
            updates["admin_password_hash"] = hash_password(payload.new_admin_password.strip())

        for key, val in updates.items():
            conn.execute(
                "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, val),
            )
        settings = get_settings_dict(conn)
        resp_payload = _public_shop_payload(settings)
        resp_payload["telegram_bot_token"] = settings.get("telegram_bot_token", "")
        resp_payload["telegram_chat_id"] = settings.get("telegram_chat_id", "")
        return {"settings": resp_payload}


@app.post("/api/admin/notifications/test")
def api_admin_test_telegram(payload: TelegramTestPayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        settings = get_settings_dict(conn)
    token = payload.telegram_bot_token.strip() or settings.get("telegram_bot_token", "")
    chat_id = payload.telegram_chat_id.strip() or settings.get("telegram_chat_id", "")
    ok, msg = send_telegram_notification(
        token,
        chat_id,
        "✅ ทดสอบระบบแจ้งเตือนออเดอร์ร้าน N3D Print & Design เชื่อมต่อสำเร็จแล้ว!",
    )
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "message": msg}


@app.post("/api/admin/settings/qr")
async def api_admin_upload_store_qr(request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        old_qr = conn.execute("SELECT value FROM settings WHERE key = 'qr_image_url'").fetchone()
        old_url = old_qr["value"] if old_qr else ""

    raw_bytes = await request.body()
    new_url = _save_uploaded_image(raw_bytes, folder="store", max_dim=1000)

    with get_conn() as conn:
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('qr_image_url', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (new_url,),
        )
    if old_url:
        _delete_upload_file(old_url)
    return {"qr_image_url": new_url}


@app.put("/api/admin/theme")
def api_admin_update_theme(payload: ThemeUpdatePayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        theme = _normalize_theme(payload.default_theme)
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('default_theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (theme,),
        )
    return {"default_theme": theme}


@app.put("/api/admin/christmas-theme")
def api_admin_update_christmas_theme(payload: ChristmasThemeUpdatePayload, request: Request) -> dict:
    with get_conn() as conn:
        require_admin(request, _get_admin_secret(conn))
        val = "1" if payload.christmas_theme else "0"
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('christmas_theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (val,),
        )
    return {"christmas_theme": bool(payload.christmas_theme)}
