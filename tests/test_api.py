"""End-to-end API tests for N3D Print & Design storefront and admin flows."""

from __future__ import annotations

import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from app.promptpay import build_promptpay_payload, crc16_ccitt


def _make_test_png_bytes(color: tuple[int, int, int] = (255, 122, 0)) -> bytes:
    img = Image.new("RGB", (240, 240), color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestN3DApp(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp_dir.name) / "test_n3d.db"
        self.uploads_dir = Path(self.temp_dir.name) / "uploads"

        os.environ["N3D_DB_PATH"] = str(self.db_path)
        os.environ["N3D_UPLOADS_DIR"] = str(self.uploads_dir)
        os.environ["ADMIN_PASSWORD"] = "123456"

        from app.main import app

        self._client_cm = TestClient(app)
        self.client = self._client_cm.__enter__()

    def tearDown(self) -> None:
        self._client_cm.__exit__(None, None, None)
        self.temp_dir.cleanup()
        os.environ.pop("N3D_DB_PATH", None)
        os.environ.pop("N3D_UPLOADS_DIR", None)

    def _login_admin(self, password: str = "123456") -> None:
        res = self.client.post("/api/admin/login", json={"password": password})
        self.assertEqual(res.status_code, 200)

    def test_pages_and_seeded_catalog(self) -> None:
        home = self.client.get("/")
        self.assertEqual(home.status_code, 200)
        self.assertIn("N3D", home.text)
        self.assertIn("/static/js/storefront.js?v=", home.text)

        admin = self.client.get("/admin")
        self.assertEqual(admin.status_code, 200)
        self.assertIn("/static/js/admin.js?v=", admin.text)

        res = self.client.get("/api/products")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(len(data["products"]), 4)
        first_cover = data["products"][0]["cover_url"]
        img_res = self.client.get(first_cover)
        self.assertEqual(img_res.status_code, 200)

    def test_promptpay_payload_and_qr_endpoint(self) -> None:
        payload = build_promptpay_payload("0812345678", 290.0)
        self.assertIn("A000000677010111", payload)
        self.assertIn("0066812345678", payload)
        self.assertIn("5406290.00", payload)
        self.assertEqual(payload[-4:], crc16_ccitt(payload[:-4]))

        qr_res = self.client.get("/api/promptpay-qr?amount=290")
        self.assertEqual(qr_res.status_code, 200)
        qr_data = qr_res.json()
        self.assertEqual(qr_data["mode"], "promptpay")
        self.assertTrue(qr_data["qr_data_uri"].startswith("data:image/png;base64,"))

    def test_admin_auth_and_product_image_crud(self) -> None:
        # Unauthenticated access must fail
        unauth = self.client.get("/api/admin/products")
        self.assertEqual(unauth.status_code, 401)

        self._login_admin()

        # Create product
        create_res = self.client.post(
            "/api/admin/products",
            json={
                "name": "ที่วางจอยเกม 3D",
                "category": "อุปกรณ์จัดโต๊ะคอม",
                "price": 199,
                "material": "PLA+",
                "colors": "ดำ, ส้ม",
                "dimensions": "12x10 ซม.",
                "description": "แข็งแรง ทนทาน",
                "stock_status": "ready",
                "stock_qty": 5,
            },
        )
        self.assertEqual(create_res.status_code, 201)
        pid = create_res.json()["product"]["id"]

        # Upload 2 sample images
        up1 = self.client.post(
            f"/api/admin/products/{pid}/images",
            content=_make_test_png_bytes((255, 122, 0)),
            headers={"Content-Type": "image/png"},
        )
        self.assertEqual(up1.status_code, 201)
        up2 = self.client.post(
            f"/api/admin/products/{pid}/images",
            content=_make_test_png_bytes((0, 180, 255)),
            headers={"Content-Type": "image/png"},
        )
        self.assertEqual(up2.status_code, 201)
        images = up2.json()["product"]["images"]
        self.assertEqual(len(images), 2)

        # Set second image as cover
        second_id = images[1]["id"]
        cov_res = self.client.put(f"/api/admin/products/{pid}/images/{second_id}/cover")
        self.assertEqual(cov_res.status_code, 200)
        self.assertEqual(cov_res.json()["product"]["cover_url"], images[1]["image_url"])

        # Delete first image
        first_id = images[0]["id"]
        del_img = self.client.delete(f"/api/admin/products/{pid}/images/{first_id}")
        self.assertEqual(del_img.status_code, 200)
        self.assertEqual(len(del_img.json()["product"]["images"]), 1)

        # Verify public storefront serves the new product
        pub = self.client.get("/api/products")
        names = [p["name"] for p in pub.json()["products"]]
        self.assertIn("ที่วางจอยเกม 3D", names)

    def test_checkout_requires_slip_and_generates_line_oa_and_tracking(self) -> None:
        self._login_admin()
        # Configure LINE OA ID in settings
        set_res = self.client.put(
            "/api/admin/settings",
            json={
                "shop_name": "N3D — Print & Design",
                "tagline": "Test",
                "announcement": "Test",
                "promptpay_id": "0812345678",
                "bank_name": "KBank",
                "bank_account_no": "123-4-56789-0",
                "bank_account_name": "N3D",
                "shipping_fee": 50,
                "line_oa_id": "n3dprint",
                "facebook_url": "",
                "instagram_url": "",
                "new_admin_password": "",
            },
        )
        self.assertEqual(set_res.status_code, 200)

        products = self.client.get("/api/products").json()["products"]
        target = next(p for p in products if p["product_type"] == "standard")

        # Checkout without valid uploaded slip must be rejected
        bad_order = self.client.post(
            "/api/orders",
            json={
                "customer_name": "ทดสอบ",
                "customer_phone": "0891112222",
                "customer_contact": "LINE: test",
                "shipping_address": "123 ถนนสุขุมวิท กทม 10110",
                "slip_url": "/uploads/slips/nonexistent.webp",
                "note": "",
                "items": [{"product_id": target["id"], "selected_color": "ดำด้าน", "quantity": 2}],
            },
        )
        self.assertEqual(bad_order.status_code, 400)

        # Upload real slip image first
        slip_res = self.client.post(
            "/api/uploads/slip",
            content=_make_test_png_bytes((20, 180, 90)),
            headers={"Content-Type": "image/png"},
        )
        self.assertEqual(slip_res.status_code, 201 if slip_res.status_code == 201 else 200)
        slip_url = slip_res.json()["slip_url"]

        # Place valid order
        order_res = self.client.post(
            "/api/orders",
            json={
                "customer_name": "คุณสมชาย",
                "customer_phone": "0891112222",
                "customer_contact": "LINE: somchai",
                "shipping_address": "123 ถนนสุขุมวิท กทม 10110",
                "slip_url": slip_url,
                "note": "ส่งด่วน",
                "items": [{"product_id": target["id"], "selected_color": "ดำด้าน", "quantity": 2}],
            },
        )
        self.assertEqual(order_res.status_code, 201)
        data = order_res.json()
        order = data["order"]
        self.assertTrue(order["order_code"].startswith("N3D-"))
        self.assertEqual(order["total_amount"], target["price"] * 2 + 50)
        self.assertTrue(data["line_oa_url"].startswith("https://line.me/R/oaMessage/%40n3dprint/?"))

        # Track by order_code and by phone
        track1 = self.client.get(f"/api/orders/track?q={order['order_code']}")
        self.assertEqual(track1.status_code, 200)
        self.assertEqual(len(track1.json()["orders"]), 1)

        track2 = self.client.get("/api/orders/track?q=0891112222")
        self.assertEqual(track2.status_code, 200)
        self.assertEqual(track2.json()["orders"][0]["order_code"], order["order_code"])

        # Admin creates manual LINE order and updates web order status
        manual_res = self.client.post(
            "/api/admin/orders",
            json={
                "channel": "line",
                "customer_name": "ลูกค้าจากไลน์",
                "customer_phone": "0823334444",
                "customer_contact": "LINE: nong",
                "shipping_address": "เชียงใหม่ 50000",
                "shipping_fee": 50,
                "status": "printing",
                "note": "สั่งผ่านแชท",
                "items": [
                    {
                        "product_id": target["id"],
                        "product_name": target["name"],
                        "selected_color": "ส้ม",
                        "unit_price": target["price"],
                        "quantity": 1,
                    }
                ],
            },
        )
        self.assertEqual(manual_res.status_code, 201)

        upd_res = self.client.patch(
            f"/api/admin/orders/{order['id']}",
            json={"status": "shipped", "tracking_number": "TH123456789"},
        )
        self.assertEqual(upd_res.status_code, 200)
        self.assertEqual(upd_res.json()["order"]["status"], "shipped")
        self.assertEqual(upd_res.json()["order"]["tracking_number"], "TH123456789")

    def test_admin_default_theme_toggle(self) -> None:
        # Unauthenticated theme update must fail
        unauth = self.client.put("/api/admin/theme", json={"default_theme": "light"})
        self.assertEqual(unauth.status_code, 401)

        # Default starts as dark
        self.assertEqual(self.client.get("/api/shop").json()["default_theme"], "dark")
        self.assertIn('data-theme="dark"', self.client.get("/").text)

        self._login_admin()
        res = self.client.put("/api/admin/theme", json={"default_theme": "light"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["default_theme"], "light")

        # Storefront, Admin HTML, and /api/shop must reflect light immediately
        self.assertEqual(self.client.get("/api/shop").json()["default_theme"], "light")
        self.assertIn('data-theme="light"', self.client.get("/").text)
        self.assertIn('data-theme="light"', self.client.get("/admin").text)

    def test_admin_christmas_theme_toggle(self) -> None:
        unauth = self.client.put("/api/admin/christmas-theme", json={"christmas_theme": False})
        self.assertEqual(unauth.status_code, 401)

        self.assertTrue(self.client.get("/api/shop").json()["christmas_theme"])
        self.assertIn('data-christmas="on"', self.client.get("/").text)

        self._login_admin()
        res_off = self.client.put("/api/admin/christmas-theme", json={"christmas_theme": False})
        self.assertEqual(res_off.status_code, 200)
        self.assertFalse(res_off.json()["christmas_theme"])
        self.assertFalse(self.client.get("/api/shop").json()["christmas_theme"])
        self.assertIn('data-christmas="off"', self.client.get("/").text)
        self.assertIn('data-christmas="off"', self.client.get("/admin").text)

        res_on = self.client.put("/api/admin/christmas-theme", json={"christmas_theme": True})
        self.assertEqual(res_on.status_code, 200)
        self.assertTrue(res_on.json()["christmas_theme"])
        self.assertIn('data-christmas="on"', self.client.get("/").text)

    def test_clicker_letter_pricing_and_validation(self) -> None:
        products = self.client.get("/api/products").json()["products"]
        clicker = next(p for p in products if p["product_type"] == "clicker_letters")
        self.assertEqual(clicker["price"], 39)
        self.assertEqual(clicker["extra_letter_price"], 10)
        self.assertEqual(clicker["strap_price"], 10)

        slip_res = self.client.post(
            "/api/uploads/slip",
            content=_make_test_png_bytes((255, 122, 0)),
            headers={"Content-Type": "image/png"},
        )
        slip_url = slip_res.json()["slip_url"]

        # Invalid letters (digits only) must fail
        bad = self.client.post(
            "/api/orders",
            json={
                "customer_name": "ลูกค้าทดสอบ",
                "customer_phone": "0811112222",
                "shipping_address": "99 ถนนพระราม 9 กทม",
                "slip_url": slip_url,
                "items": [
                    {
                        "product_id": clicker["id"],
                        "selected_color": "ส้ม N3D",
                        "quantity": 1,
                        "letters": "123",
                        "clicker_style": "linked",
                        "add_strap": False,
                    }
                ],
            },
        )
        self.assertEqual(bad.status_code, 400)

        # ANNA (4 letters: 39 + 3*10 = 69) + strap (+10) = 79/unit, qty=2 => 158 + 50 shipping = 208
        # Plus Z (1 letter: 39) + linked + no strap = 39
        order_res = self.client.post(
            "/api/orders",
            json={
                "customer_name": "คุณแอนนา",
                "customer_phone": "0899998888",
                "customer_contact": "LINE: anna3d",
                "shipping_address": "88 ถนนลาดพร้าว กทม 10230",
                "slip_url": slip_url,
                "items": [
                    {
                        "product_id": clicker["id"],
                        "selected_color": "",
                        "quantity": 2,
                        "letters": "anna",
                        "clicker_style": "single_base",
                        "add_strap": True,
                        "single_base_color": "แดง",
                        "key_colors": [
                            {"letter": "A", "letter_color": "ดำ", "cap_color": "ขาว", "base_color": "แดง"},
                            {"letter": "N", "letter_color": "ฟ้า", "cap_color": "ขาว", "base_color": "แดง"},
                            {"letter": "N", "letter_color": "ชมพู", "cap_color": "ขาว", "base_color": "แดง"},
                            {"letter": "A", "letter_color": "ม่วง", "cap_color": "เหลือง", "base_color": "แดง"},
                        ],
                    },
                    {
                        "product_id": clicker["id"],
                        "selected_color": "",
                        "quantity": 1,
                        "letters": "Z",
                        "clicker_style": "linked",
                        "add_strap": False,
                        "key_colors": [
                            {"letter": "Z", "letter_color": "ขาว", "cap_color": "ดำ", "base_color": "เขียว"},
                        ],
                    },
                ],
            },
        )
        self.assertEqual(order_res.status_code, 201)
        data = order_res.json()
        order = data["order"]
        self.assertEqual(order["items"][0]["unit_price"], 79.0)
        self.assertEqual(order["items"][1]["unit_price"], 39.0)
        self.assertEqual(order["subtotal"], 79.0 * 2 + 39.0)
        self.assertEqual(order["total_amount"], 79.0 * 2 + 39.0 + 50.0)
        self.assertIn("อักษร: ANNA (4 ตัว)", order["items"][0]["custom_spec"])
        self.assertIn("หลายปุ่ม + ฐานชื่อบนฐานเดียว (ฐานล่าง: แดง)", order["items"][0]["custom_spec"])
        self.assertIn("เพิ่มเชือก", order["items"][0]["custom_spec"])
        self.assertIn("2.N(อักษร:ฟ้า/บน:ขาว)", order["items"][0]["custom_spec"])
        self.assertIn("1.Z(อักษร:ขาว/บน:ดำ/ล่าง:เขียว)", order["items"][1]["custom_spec"])
        self.assertIn("ANNA", data["summary_text"])

    def test_telegram_notification_privacy_and_order_trigger(self) -> None:
        unauth = self.client.post("/api/admin/notifications/test", json={})
        self.assertEqual(unauth.status_code, 401)

        self._login_admin()
        set_res = self.client.put(
            "/api/admin/settings",
            json={
                "shop_name": "N3D — Print & Design",
                "tagline": "Test",
                "announcement": "",
                "promptpay_id": "0812345678",
                "bank_name": "KBank",
                "bank_account_no": "123-4",
                "bank_account_name": "N3D",
                "shipping_fee": 50,
                "line_oa_id": "",
                "facebook_url": "",
                "instagram_url": "",
                "telegram_bot_token": "99999:FAKE_TOKEN",
                "telegram_chat_id": "123456789",
                "default_theme": "dark",
                "new_admin_password": "",
            },
        )
        self.assertEqual(set_res.status_code, 200)
        self.assertEqual(set_res.json()["settings"]["telegram_bot_token"], "99999:FAKE_TOKEN")

        # Public shop endpoint must NEVER expose bot token or chat id
        pub_shop = self.client.get("/api/shop").json()
        self.assertNotIn("telegram_bot_token", pub_shop)
        self.assertNotIn("telegram_chat_id", pub_shop)

        products = self.client.get("/api/products").json()["products"]
        std_prod = next(p for p in products if p["product_type"] == "standard")
        slip_url = self.client.post(
            "/api/uploads/slip",
            content=_make_test_png_bytes((0, 180, 255)),
            headers={"Content-Type": "image/png"},
        ).json()["slip_url"]

        with patch("app.main.send_telegram_notification") as mock_tg:
            mock_tg.return_value = (True, "OK")
            order_res = self.client.post(
                "/api/orders",
                json={
                    "customer_name": "ทดสอบแจ้งเตือน",
                    "customer_phone": "0812345678",
                    "shipping_address": "-",
                    "slip_url": slip_url,
                    "items": [{"product_id": std_prod["id"], "selected_color": "", "quantity": 1}],
                },
            )
            self.assertEqual(order_res.status_code, 201)
            self.assertEqual(mock_tg.call_count, 1)
            args = mock_tg.call_args[0]
            self.assertEqual(args[0], "99999:FAKE_TOKEN")
            self.assertEqual(args[1], "123456789")
            self.assertIn("มีออเดอร์ใหม่เข้ามา", args[2])
            self.assertTrue(Path(args[3]).is_file())


if __name__ == "__main__":
    unittest.main()
