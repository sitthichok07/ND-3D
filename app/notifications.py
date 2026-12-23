"""Instant Telegram Bot notification helper for new website orders."""

from __future__ import annotations

import logging
from pathlib import Path

import httpx

logger = logging.getLogger(__name__)


def send_telegram_notification(
    bot_token: str,
    chat_id: str,
    message_text: str,
    slip_file_path: Path | None = None,
) -> tuple[bool, str]:
    """Send order summary (and optional payment slip photo) via Telegram Bot API."""
    token = (bot_token or "").strip()
    target_chat = (chat_id or "").strip()
    if not token or not target_chat:
        return False, "ยังไม่ได้ตั้งค่า Telegram Bot Token หรือ Chat ID"

    base_url = f"https://api.telegram.org/bot{token}"

    try:
        with httpx.Client(timeout=10.0) as client:
            if slip_file_path and slip_file_path.is_file():
                caption = message_text[:1000]
                with slip_file_path.open("rb") as fp:
                    resp = client.post(
                        f"{base_url}/sendPhoto",
                        data={"chat_id": target_chat, "caption": caption},
                        files={"photo": (slip_file_path.name, fp, "image/webp")},
                    )
                if resp.status_code != 200:
                    err = resp.json().get("description", resp.text) if resp.content else f"HTTP {resp.status_code}"
                    logger.warning("Telegram sendPhoto failed: %s", err)
                    return False, f"ส่งแจ้งเตือนไม่สำเร็จ: {err}"

                if len(message_text) > 1000:
                    client.post(
                        f"{base_url}/sendMessage",
                        json={"chat_id": target_chat, "text": message_text[1000:4000]},
                    )
                return True, "ส่งแจ้งเตือนพร้อมสลิปเข้า Telegram สำเร็จ"

            resp = client.post(
                f"{base_url}/sendMessage",
                json={"chat_id": target_chat, "text": message_text[:4000]},
            )
            if resp.status_code != 200:
                err = resp.json().get("description", resp.text) if resp.content else f"HTTP {resp.status_code}"
                logger.warning("Telegram sendMessage failed: %s", err)
                return False, f"ส่งแจ้งเตือนไม่สำเร็จ: {err}"
            return True, "ส่งข้อความทดสอบเข้า Telegram สำเร็จ"
    except Exception as exc:
        logger.warning("Telegram request error: %s", exc)
        return False, f"เชื่อมต่อ Telegram ไม่ได้: {exc}"
