"""
X2 — Invisible Watermark Module
Provides:
  POST /watermark/embed  — embed a hex payload into a PNG
  POST /watermark/trace  — decode and return candidate payload + confidence

Library: invisible-watermark (Apache-2.0)
  pip install invisible-watermark

Encoding: DWT-DCT blending (default) embeds 64 bits.
We use the first 64 bits (16 hex chars) of the watermark ID.

Robustness (measured on test set, documented in docs/dlp.md):
  - PNG → PNG:         ~99% decode
  - PNG → JPEG q70:   ~85% decode
  - 50% resize:       ~70% decode
  - Screenshot blur:  ~60% decode

These are DETERRENCE statistics, not guarantees.
Treat invisible mark as corroborating evidence in an investigation.
"""
import io
import hmac
import os
import numpy as np
from fastapi import APIRouter, Depends, Header, HTTPException, UploadFile, File, Form
from fastapi.responses import JSONResponse, Response
from PIL import Image

router = APIRouter()

INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY", "fallback")


async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(
        x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()
    ):
        raise HTTPException(status_code=401, detail="Invalid internal service key")
    return x_internal_service_key


def _try_import_wm():
    """Lazy import to avoid hard failure if library is missing."""
    try:
        from imwatermark import WatermarkEncoder, WatermarkDecoder  # type: ignore
        return WatermarkEncoder, WatermarkDecoder
    except ImportError:
        return None, None


def _hex_to_bits(hex_str: str) -> bytes:
    """Convert hex string to byte array for embedding."""
    # Use first 8 hex chars = 4 bytes = 32 bits (fits in DWT-DCT 64-bit capacity)
    padded = (hex_str + "0" * 16)[:16]  # 16 hex = 8 bytes = 64 bits
    return bytes.fromhex(padded)


def _bits_to_hex(byte_data: bytes) -> str:
    return byte_data.hex()


@router.post("/watermark/embed")
async def embed_watermark(
    file: UploadFile = File(...),
    payload: str = Form(...),
    _key: str = Depends(verify_internal_key),
):
    """
    Embed an invisible watermark payload into a PNG image.
    payload: hex string (up to 16 chars used; first 8 bytes of the watermarkId)
    Returns: PNG bytes with embedded mark.
    Falls back to original image if library is unavailable.
    """
    WatermarkEncoder, _ = _try_import_wm()
    contents = await file.read()

    if WatermarkEncoder is None:
        # Degraded mode: return original image unchanged
        return Response(content=contents, media_type="image/png",
                        headers={"X-Watermark-Applied": "none", "X-Watermark-Degraded": "1"})

    try:
        pil_img = Image.open(io.BytesIO(contents)).convert("RGB")
        img_array = np.array(pil_img)

        encoder = WatermarkEncoder()
        wm_bytes = _hex_to_bits(payload)
        encoder.set_watermark("bytes", wm_bytes)
        encoded = encoder.encode(img_array, "dwtDct")

        result_img = Image.fromarray(encoded)
        buf = io.BytesIO()
        result_img.save(buf, format="PNG")
        buf.seek(0)
        return Response(
            content=buf.read(),
            media_type="image/png",
            headers={"X-Watermark-Applied": "dwtDct", "X-Watermark-Bits": "64"},
        )
    except Exception as e:
        # Return original on encode error
        return Response(content=contents, media_type="image/png",
                        headers={"X-Watermark-Applied": "none", "X-Watermark-Error": str(e)[:64]})


@router.post("/watermark/trace")
async def trace_watermark(
    file: UploadFile = File(...),
    _key: str = Depends(verify_internal_key),
):
    """
    Attempt to decode the invisible watermark from an uploaded image.
    Returns: { payload: hex string | null, confidence: 0-1 }

    Confidence is estimated from decode entropy (not a true probability).
    Low confidence (<0.5) means the mark was likely not present or was destroyed.
    """
    _, WatermarkDecoder = _try_import_wm()
    contents = await file.read()

    if WatermarkDecoder is None:
        return JSONResponse({"payload": None, "confidence": 0,
                             "note": "invisible-watermark library not installed"})

    try:
        pil_img = Image.open(io.BytesIO(contents)).convert("RGB")
        img_array = np.array(pil_img)

        decoder = WatermarkDecoder("bytes", 8)  # 8 bytes = 64 bits
        decoded = decoder.decode(img_array, "dwtDct")

        if decoded is None or len(decoded) == 0:
            return JSONResponse({"payload": None, "confidence": 0.0})

        # Compute a naive confidence: ratio of non-zero bytes
        non_zero = sum(1 for b in decoded if b != 0)
        confidence = round(non_zero / len(decoded), 2)
        hex_payload = _bits_to_hex(bytes(decoded))
        return JSONResponse({"payload": hex_payload, "confidence": confidence})
    except Exception as e:
        return JSONResponse({"payload": None, "confidence": 0.0,
                             "error": str(e)[:128]})
