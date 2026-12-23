"""Thai PromptPay EMVCo QR payload & SVG/PNG image generator."""

from __future__ import annotations

import base64
import io
import re
import qrcode
from qrcode.image.svg import SvgPathImage


def _tlv(tag: str, value: str) -> str:
    return f"{tag}{len(value):02d}{value}"


def crc16_ccitt(data: str) -> str:
    """Compute CRC16-CCITT (0xFFFF initial, 0x1021 polynomial) for EMVCo QR."""
    crc = 0xFFFF
    for byte in data.encode("ascii"):
        crc ^= byte << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return f"{crc:04X}"


def normalize_promptpay_target(raw_target: str) -> tuple[str, str] | None:
    """Return (subtag, normalized_value) for Thai mobile, national ID, or e-wallet."""
    digits = re.sub(r"\D", "", raw_target or "")
    if not digits:
        return None
    if len(digits) == 10 and digits.startswith("0"):
        return ("01", f"0066{digits[1:]}")
    if len(digits) == 12 and digits.startswith("66"):
        return ("01", f"00{digits}")
    if len(digits) == 13:
        return ("02", digits)
    if len(digits) == 15:
        return ("03", digits)
    return None


def build_promptpay_payload(target: str, amount: float | None = None) -> str:
    """Build a valid Thai PromptPay EMVCo QR string."""
    normalized = normalize_promptpay_target(target)
    if not normalized:
        raise ValueError("Invalid PromptPay ID (use 10-digit phone or 13-digit ID)")

    subtag, target_value = normalized
    has_amount = amount is not None and amount > 0

    merchant_info = _tlv("00", "A000000677010111") + _tlv(subtag, target_value)
    parts = [
        _tlv("00", "01"),
        _tlv("01", "12" if has_amount else "11"),
        _tlv("29", merchant_info),
        _tlv("58", "TH"),
        _tlv("53", "764"),
    ]
    if has_amount:
        parts.append(_tlv("54", f"{amount:.2f}"))

    raw_without_crc = "".join(parts) + "6304"
    return raw_without_crc + crc16_ccitt(raw_without_crc)


def generate_promptpay_qr_data_uri(target: str, amount: float | None = None) -> dict[str, str]:
    """Generate PromptPay payload and PNG data URI for easy display in checkout."""
    payload = build_promptpay_payload(target, amount)
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0B0E14", back_color="#FFFFFF")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return {
        "payload": payload,
        "qr_data_uri": f"data:image/png;base64,{encoded}",
    }


def generate_promptpay_svg(target: str, amount: float | None = None) -> str:
    """Generate PromptPay QR as SVG string."""
    payload = build_promptpay_payload(target, amount)
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(image_factory=SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    return buf.getvalue().decode("utf-8")
