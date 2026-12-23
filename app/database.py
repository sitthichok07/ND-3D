"""SQLite persistence layer (WAL mode) and starter catalog seeding."""

from __future__ import annotations

import math
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Iterator

from PIL import Image, ImageDraw

from app.auth import hash_password

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "nd_printer_3d.db"
DEFAULT_UPLOADS_DIR = BASE_DIR / "uploads"


def get_db_path() -> Path:
    return Path(os.getenv("N3D_DB_PATH") or DEFAULT_DB_PATH)


def get_uploads_dir() -> Path:
    return Path(os.getenv("N3D_UPLOADS_DIR") or DEFAULT_UPLOADS_DIR)


def ensure_dirs() -> None:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    uploads = get_uploads_dir()
    (uploads / "products").mkdir(parents=True, exist_ok=True)
    (uploads / "slips").mkdir(parents=True, exist_ok=True)
    (uploads / "store").mkdir(parents=True, exist_ok=True)


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    ensure_dirs()
    conn = sqlite3.connect(str(get_db_path()), timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _generate_demo_image(dest_path: Path, variant: str, accent_rgb: tuple[int, int, int], secondary_rgb: tuple[int, int, int]) -> None:
    """Create a crisp studio-lit geometric 3D-print product illustration (image only, no text)."""
    size = 900
    img = Image.new("RGB", (size, size), (16, 21, 31))
    draw = ImageDraw.Draw(img)

    # Subtle studio grid & radial pedestal glow
    for x in range(0, size, 45):
        draw.line([(x, 0), (x, size)], fill=(23, 30, 44), width=1)
    for y in range(0, size, 45):
        draw.line([(0, y), (size, y)], fill=(23, 30, 44), width=1)

    # Studio circular base plate
    draw.ellipse([170, 560, 730, 760], fill=(24, 32, 48), outline=(44, 58, 84), width=3)
    draw.ellipse([215, 585, 685, 735], fill=(18, 24, 36), outline=secondary_rgb, width=2)

    cx, cy = 450, 405
    if variant == "headphone_stand":
        # Sleek 3D-printed geometric headphone stand silhouette
        draw.rounded_rectangle([395, 220, 505, 645], radius=24, fill=(32, 41, 58), outline=accent_rgb, width=4)
        draw.rounded_rectangle([290, 175, 610, 245], radius=32, fill=accent_rgb, outline=(255, 210, 160), width=3)
        draw.polygon([(330, 645), (570, 645), (535, 595), (365, 595)], fill=secondary_rgb)
    elif variant == "headphone_stand_side":
        draw.rounded_rectangle([415, 200, 485, 645], radius=18, fill=secondary_rgb, outline=(180, 235, 255), width=3)
        draw.arc([280, 160, 620, 320], start=180, end=360, fill=accent_rgb, width=28)
        draw.rounded_rectangle([340, 610, 560, 665], radius=16, fill=(38, 48, 68), outline=accent_rgb, width=3)
    elif variant == "keycap_artisan":
        # Isometric artisan keycap with inner crystal core
        draw.polygon([(450, 190), (650, 300), (450, 410), (250, 300)], fill=accent_rgb, outline=(255, 230, 195), width=4)
        draw.polygon([(250, 300), (450, 410), (450, 585), (250, 465)], fill=(30, 39, 56), outline=secondary_rgb, width=3)
        draw.polygon([(650, 300), (450, 410), (450, 585), (650, 465)], fill=(22, 29, 43), outline=secondary_rgb, width=3)
        draw.polygon([(450, 240), (565, 300), (450, 360), (335, 300)], fill=secondary_rgb)
    elif variant == "keycap_artisan_top":
        draw.rounded_rectangle([240, 210, 660, 630], radius=64, fill=(30, 39, 56), outline=accent_rgb, width=6)
        draw.rounded_rectangle([305, 275, 595, 565], radius=40, fill=accent_rgb, outline=(255, 230, 200), width=4)
        draw.ellipse([395, 365, 505, 475], fill=secondary_rgb)
    elif variant == "organizer":
        # Honeycomb modular desk organizer
        hex_centers = [(375, 360), (525, 360), (450, 490)]
        for hx, hy in hex_centers:
            pts = []
            for k in range(6):
                ang = math.radians(60 * k + 30)
                pts.append((hx + 92 * math.cos(ang), hy + 92 * math.sin(ang)))
            draw.polygon(pts, fill=(32, 41, 58), outline=accent_rgb, width=5)
            inner = []
            for k in range(6):
                ang = math.radians(60 * k + 30)
                inner.append((hx + 66 * math.cos(ang), hy + 66 * math.sin(ang)))
            draw.polygon(inner, fill=(18, 24, 36), outline=secondary_rgb, width=3)
    elif variant == "organizer_angle":
        for idx, (x1, y1, x2, y2, col) in enumerate([
            (240, 280, 420, 620, accent_rgb),
            (380, 220, 540, 620, secondary_rgb),
            (500, 330, 660, 620, (245, 158, 11)),
        ]):
            draw.rounded_rectangle([x1, y1, x2, y2], radius=22, fill=(28, 36, 52), outline=col, width=5)
    elif variant == "dragon_flexi":
        # Articulated flexi model segments
        for i in range(6):
            rx = 240 + i * 72
            ry = 410 + int(math.sin(i * 0.9) * 55)
            r = 56 - i * 4
            col = accent_rgb if i % 2 == 0 else secondary_rgb
            draw.ellipse([rx - r, ry - r, rx + r, ry + r], fill=(30, 40, 58), outline=col, width=6)
            draw.ellipse([rx - r // 2, ry - r // 2, rx + r // 2, ry + r // 2], fill=col)
    elif variant == "clicker_linked":
        # Interlocking individual keycap clicker bases + strap loop
        draw.arc([160, 390, 260, 490], start=60, end=300, fill=secondary_rgb, width=10)
        for i in range(3):
            bx = 245 + i * 150
            draw.rounded_rectangle([bx, 395, bx + 132, 520], radius=22, fill=(24, 32, 48), outline=secondary_rgb, width=4)
            draw.rounded_rectangle([bx + 14, 345, bx + 118, 455], radius=18, fill=accent_rgb if i % 2 == 0 else (34, 46, 68), outline=(255, 225, 190), width=4)
            draw.rounded_rectangle([bx + 28, 360, bx + 104, 425], radius=12, fill=(255, 255, 255) if i % 2 == 0 else secondary_rgb)
    elif variant == "clicker_single_base":
        # Multiple keycaps mounted on one unified solid studio base
        draw.rounded_rectangle([200, 430, 700, 545], radius=28, fill=(28, 38, 56), outline=accent_rgb, width=5)
        for i in range(3):
            kx = 240 + i * 150
            draw.rounded_rectangle([kx, 345, kx + 120, 455], radius=20, fill=secondary_rgb if i == 1 else accent_rgb, outline=(255, 235, 210), width=4)
            draw.rounded_rectangle([kx + 18, 363, kx + 102, 425], radius=12, fill=(18, 24, 36))
    else:
        for i in range(5):
            r = 160 - i * 26
            col = accent_rgb if i % 2 == 0 else secondary_rgb
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col, width=6)

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(dest_path), format="PNG", optimize=True)


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db() -> None:
    """Create tables if needed and seed default settings + starter sample products."""
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'ทั่วไป',
                price REAL NOT NULL DEFAULT 0,
                product_type TEXT NOT NULL DEFAULT 'standard',
                extra_letter_price REAL NOT NULL DEFAULT 10,
                strap_price REAL NOT NULL DEFAULT 10,
                material TEXT NOT NULL DEFAULT 'PLA+',
                colors TEXT NOT NULL DEFAULT 'ดำ, ขาว, ส้ม',
                dimensions TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '',
                stock_status TEXT NOT NULL DEFAULT 'ready',
                stock_qty INTEGER NOT NULL DEFAULT 10,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS product_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL,
                image_url TEXT NOT NULL,
                is_cover INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_code TEXT NOT NULL UNIQUE,
                channel TEXT NOT NULL DEFAULT 'web',
                customer_name TEXT NOT NULL,
                customer_phone TEXT NOT NULL DEFAULT '',
                customer_contact TEXT NOT NULL DEFAULT '',
                shipping_address TEXT NOT NULL DEFAULT '',
                payment_method TEXT NOT NULL DEFAULT 'promptpay',
                slip_url TEXT NOT NULL DEFAULT '',
                subtotal REAL NOT NULL DEFAULT 0,
                shipping_fee REAL NOT NULL DEFAULT 0,
                total_amount REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'pending',
                tracking_number TEXT NOT NULL DEFAULT '',
                note TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                product_id INTEGER,
                product_name TEXT NOT NULL,
                selected_color TEXT NOT NULL DEFAULT '',
                custom_spec TEXT NOT NULL DEFAULT '',
                custom_data TEXT NOT NULL DEFAULT '',
                unit_price REAL NOT NULL,
                quantity INTEGER NOT NULL,
                FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )

        # Safe incremental migrations for existing databases
        _ensure_column(conn, "products", "product_type", "TEXT NOT NULL DEFAULT 'standard'")
        _ensure_column(conn, "products", "extra_letter_price", "REAL NOT NULL DEFAULT 10")
        _ensure_column(conn, "products", "strap_price", "REAL NOT NULL DEFAULT 10")
        _ensure_column(conn, "order_items", "custom_spec", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "order_items", "custom_data", "TEXT NOT NULL DEFAULT ''")

        initial_password = os.getenv("ADMIN_PASSWORD") or "123456"
        defaults = {
            "shop_name": "N3D — Print & Design",
            "tagline": "งานปริ้น 3 มิติคุณภาพคมชัด เลือกชมตัวอย่างสินค้าและสั่งซื้อออนไลน์ได้ทันที",
            "announcement": "สั่งผลิตและจัดส่งทุกวันจันทร์ - เสาร์ | กดสั่งซื้อแล้วส่งสรุปออเดอร์เข้า LINE OA ได้เลย",
            "promptpay_id": "0812345678",
            "bank_name": "กสิกรไทย (KBank)",
            "bank_account_no": "123-4-56789-0",
            "bank_account_name": "N3D Print & Design",
            "qr_image_url": "",
            "shipping_fee": "50",
            "line_oa_id": "",
            "facebook_url": "",
            "instagram_url": "",
            "telegram_bot_token": "",
            "telegram_chat_id": "",
            "default_theme": "dark",
            "christmas_theme": "1",
            "app_secret": os.getenv("APP_SECRET") or secrets.token_hex(32),
            "admin_password_hash": hash_password(initial_password),
        }
        for key, val in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (key, val),
            )

        existing_count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        if existing_count == 0:
            _seed_starter_products(conn)
        _ensure_starter_clicker_product(conn)


def _insert_product_with_images(conn: sqlite3.Connection, item: dict) -> None:
    uploads = get_uploads_dir()
    now = _now_iso()
    cur = conn.execute(
        """
        INSERT INTO products
            (name, category, price, product_type, extra_letter_price, strap_price,
             material, colors, dimensions, description, stock_status, stock_qty, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item["name"],
            item["category"],
            item["price"],
            item.get("product_type", "standard"),
            item.get("extra_letter_price", 10),
            item.get("strap_price", 10),
            item["material"],
            item["colors"],
            item["dimensions"],
            item["description"],
            item["stock_status"],
            item["stock_qty"],
            now,
            now,
        ),
    )
    product_id = cur.lastrowid
    for idx, (filename, variant, c1, c2) in enumerate(item["images"]):
        dest = uploads / "products" / filename
        if not dest.exists():
            _generate_demo_image(dest, variant, c1, c2)
        conn.execute(
            """
            INSERT INTO product_images (product_id, image_url, is_cover, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (product_id, f"/uploads/products/{filename}", 1 if idx == 0 else 0, idx, now),
        )


def _ensure_starter_clicker_product(conn: sqlite3.Connection) -> None:
    exists = conn.execute(
        "SELECT 1 FROM products WHERE product_type = 'clicker_letters' LIMIT 1"
    ).fetchone()
    if exists:
        return
    _insert_product_with_images(
        conn,
        {
            "name": "คิกเกอร์ตัวอักษร A-Z สั่งทำชื่อได้ (Custom Clicker)",
            "category": "คีย์แคป & แกดเจ็ต",
            "price": 39,
            "product_type": "clicker_letters",
            "extra_letter_price": 10,
            "strap_price": 10,
            "material": "PLA+ & Mechanical Switch",
            "colors": "แดง, ดำ, ขาว, ชมพู, ฟ้า, ม่วง, เขียว, เหลือง",
            "dimensions": "สวิตช์กดเสียงคลิก / เลือกฐานต่อทีละตัวหรือฐานเดียว",
            "description": "พวงกุญแจคิกเกอร์กดสนุก เลือกตัวอักษร A-Z เรียงเป็นชื่อได้เอง ตัวแรก 39 บาท ตัวถัดไปเพิ่มตัวละ 10 บาท เลือกแบบฐานต่อกันทีละตัวหรือฐานเดียวได้ พร้อมตัวเลือกเพิ่มเชือกคล้อง +10 บาท",
            "stock_status": "made_to_order",
            "stock_qty": 99,
            "images": [
                ("demo_clicker_1.png", "clicker_linked", (255, 122, 0), (0, 180, 255)),
                ("demo_clicker_2.png", "clicker_single_base", (0, 180, 255), (255, 122, 0)),
            ],
        },
    )


def _seed_starter_products(conn: sqlite3.Connection) -> None:
    starter_items = [
        {
            "name": "ขาตั้งหูฟังเรขาคณิต (Geometric Stand)",
            "category": "อุปกรณ์จัดโต๊ะคอม",
            "price": 290,
            "material": "PLA+ Matte",
            "colors": "ดำด้าน, ส้ม N3D, ขาว, เทาไทเทเนียม",
            "dimensions": "สูง 24 ซม. x ฐาน 12 ซม.",
            "description": "ขาตั้งหูฟังแบบพิมพ์ 3D โครงสร้างแข็งแรง รองรับหูฟังครอบหูทุกขนาด ผิวเรียบเนียนสวยเข้ากับโต๊ะคอม",
            "stock_status": "ready",
            "stock_qty": 8,
            "images": [
                ("demo_stand_1.png", "headphone_stand", (255, 122, 0), (0, 180, 255)),
                ("demo_stand_2.png", "headphone_stand_side", (0, 180, 255), (255, 122, 0)),
            ],
        },
        {
            "name": "คีย์แคป 3D Artisan ทรงคริสตัล",
            "category": "คีย์แคป & แกดเจ็ต",
            "price": 159,
            "material": "Resin + PLA+",
            "colors": "ส้ม-ดำ, ฟ้าไซเบอร์, ขาวมุก",
            "dimensions": "ขนาด 1u (MX Stem)",
            "description": "คีย์แคปแต่งคีย์บอร์ด Mechanical รองรับสวิตช์ MX ทุกยี่ห้อ งานพิมพ์ละเอียดสูง",
            "stock_status": "ready",
            "stock_qty": 15,
            "images": [
                ("demo_keycap_1.png", "keycap_artisan", (255, 122, 0), (0, 180, 255)),
                ("demo_keycap_2.png", "keycap_artisan_top", (0, 180, 255), (255, 122, 0)),
            ],
        },
        {
            "name": "กล่องจัดระเบียบรังผึ้งโมดูลาร์ (Hex Organizer)",
            "category": "อุปกรณ์จัดโต๊ะคอม",
            "price": 220,
            "material": "PETG แข็งแรงพิเศษ",
            "colors": "ดำด้าน, ขาว, ฟ้าไซเบอร์, ส้ม",
            "dimensions": "กว้าง 16 ซม. x สูง 11 ซม.",
            "description": "ช่องเก็บปากกา แฟลชไดรฟ์ และของใช้บนโต๊ะทำงาน ดีไซน์รังผึ้ง 3 ช่องต่อกันได้",
            "stock_status": "made_to_order",
            "stock_qty": 20,
            "images": [
                ("demo_org_1.png", "organizer", (255, 122, 0), (0, 180, 255)),
                ("demo_org_2.png", "organizer_angle", (0, 180, 255), (255, 122, 0)),
            ],
        },
        {
            "name": "โมเดลมังกรข้อต่อขยับได้ (Flexi Dragon)",
            "category": "ของตกแต่ง & ฟิกเกอร์",
            "price": 350,
            "material": "Silk PLA Two-Tone",
            "colors": "ส้ม-ฟ้าเมทัลลิก, ดำ-ทอง, เขียว-น้ำเงิน",
            "dimensions": "ความยาว 35 ซม.",
            "description": "โมเดลขยับข้อต่อได้ตลอดลำตัว พิมพ์ชิ้นเดียวไร้รอยต่อ เหมาะตั้งโชว์หรือเป็นของขวัญ",
            "stock_status": "ready",
            "stock_qty": 5,
            "images": [
                ("demo_dragon_1.png", "dragon_flexi", (255, 122, 0), (0, 180, 255)),
                ("demo_dragon_2.png", "dragon_detail", (0, 180, 255), (255, 122, 0)),
            ],
        },
    ]

    for item in starter_items:
        _insert_product_with_images(conn, item)


def get_settings_dict(conn: sqlite3.Connection) -> dict[str, str]:
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    return {row["key"]: row["value"] for row in rows}


def serialize_product(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    images = conn.execute(
        """
        SELECT id, image_url, is_cover, sort_order
        FROM product_images
        WHERE product_id = ?
        ORDER BY is_cover DESC, sort_order ASC, id ASC
        """,
        (row["id"],),
    ).fetchall()
    image_list = [dict(img) for img in images]
    cover_url = image_list[0]["image_url"] if image_list else ""
    color_options = [c.strip() for c in (row["colors"] or "").split(",") if c.strip()]
    return {
        "id": row["id"],
        "name": row["name"],
        "category": row["category"],
        "price": row["price"],
        "product_type": row["product_type"],
        "extra_letter_price": row["extra_letter_price"],
        "strap_price": row["strap_price"],
        "material": row["material"],
        "colors": row["colors"],
        "color_options": color_options,
        "dimensions": row["dimensions"],
        "description": row["description"],
        "stock_status": row["stock_status"],
        "stock_qty": row["stock_qty"],
        "cover_url": cover_url,
        "images": image_list,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_order(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    items = conn.execute(
        """
        SELECT id, product_id, product_name, selected_color, custom_spec, custom_data, unit_price, quantity
        FROM order_items
        WHERE order_id = ?
        ORDER BY id ASC
        """,
        (row["id"],),
    ).fetchall()
    return {
        "id": row["id"],
        "order_code": row["order_code"],
        "channel": row["channel"],
        "customer_name": row["customer_name"],
        "customer_phone": row["customer_phone"],
        "customer_contact": row["customer_contact"],
        "shipping_address": row["shipping_address"],
        "payment_method": row["payment_method"],
        "slip_url": row["slip_url"],
        "subtotal": row["subtotal"],
        "shipping_fee": row["shipping_fee"],
        "total_amount": row["total_amount"],
        "status": row["status"],
        "tracking_number": row["tracking_number"],
        "note": row["note"],
        "created_at": row["created_at"],
        "items": [dict(i) for i in items],
    }


def generate_next_order_code(conn: sqlite3.Connection) -> str:
    prefix = datetime.now().strftime("N3D-%y%m")
    count = conn.execute(
        "SELECT COUNT(*) FROM orders WHERE order_code LIKE ?",
        (f"{prefix}-%",),
    ).fetchone()[0]
    seq = count + 1
    while True:
        candidate = f"{prefix}-{seq:04d}"
        exists = conn.execute(
            "SELECT 1 FROM orders WHERE order_code = ?", (candidate,)
        ).fetchone()
        if not exists:
            return candidate
        seq += 1
