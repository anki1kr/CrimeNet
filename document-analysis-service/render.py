"""
X2 — Document Render Module
Provides the /render endpoint: fetches an evidence file from S3/R2,
rasterizes the requested page to PNG at 150 DPI, overlays a dynamic
visible watermark tiled diagonally plus a corner stamp, returns PNG bytes.

Called only by the server (X-Internal-Service-Key auth). Never called
by the browser directly.

Dependencies: boto3, pdfplumber, Pillow (already in requirements.txt).
Sharp/node-canvas visible watermark is also acceptable but Python is
simpler since this service already has Pillow.
"""
import os
import io
import math
import json
import boto3
import tempfile
import pdfplumber
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import Response
from PIL import Image, ImageDraw, ImageFont, ImageOps

import limits
from auth import verify_internal_key
from text_page import readable_json, render_text_page

router = APIRouter()

if not os.environ.get("INTERNAL_SERVICE_KEY"):
    # No built-in fallback: a guessable key would open the service to anyone on the network.
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")
S3_ENDPOINT = os.environ.get("S3_ENDPOINT", "http://localhost:9000")
S3_ACCESS_KEY = os.environ.get("S3_ACCESS_KEY_ID", "dummy")
S3_SECRET_KEY = os.environ.get("S3_SECRET_ACCESS_KEY", "dummy")
S3_REGION = os.environ.get("S3_REGION", "auto")
S3_BUCKET = os.environ.get("S3_BUCKET", "crimenet-evidence")

RENDER_DPI = 150
RESTRICTED_DPI = 120  # Slightly lower for RESTRICTED to limit detail
WATERMARK_OPACITY = 60   # 0-255; ~24% visible at low opacity
WATERMARK_FONT_SIZE = 18
CROP_WIDTH = 360   # a face cut-out is shown at this width

def _s3_client():
    return boto3.client(
        "s3",
        endpoint_url=S3_ENDPOINT,
        aws_access_key_id=S3_ACCESS_KEY,
        aws_secret_access_key=S3_SECRET_KEY,
        region_name=S3_REGION,
    )


def _fetch_from_s3(storage_key: str) -> bytes:
    """Download an object from the configured S3/R2 bucket."""
    try:
        s3 = _s3_client()
        obj = s3.get_object(Bucket=S3_BUCKET, Key=storage_key)
        limits.check_bytes(obj.get("ContentLength", 0))
        return obj["Body"].read()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"S3 fetch failed: {e}")


def _rasterize_page(file_bytes: bytes, mime_type: str, page: int, dpi: int) -> Image.Image:
    """Convert a page of a document to a PIL Image."""
    if mime_type == "application/pdf":
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name
        try:
            with pdfplumber.open(tmp_path) as pdf:
                idx = max(0, page - 1)
                if idx >= len(pdf.pages):
                    idx = len(pdf.pages) - 1
                sheet = pdf.pages[idx]
                limits.check_dimensions(sheet.width * dpi / 72, sheet.height * dpi / 72)
                pil_page = sheet.to_image(resolution=dpi).original
                return pil_page.convert("RGBA")
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
    elif mime_type == "text/plain":
        return render_text_page(file_bytes, page, dpi)
    elif mime_type == "application/json":
        return render_text_page(readable_json(file_bytes), page, dpi)
    else:
        # Image file (PNG, JPEG, TIFF, etc.)
        img = limits.open_image(file_bytes).convert("RGBA")
        # Scale to target DPI equivalent, without enlarging past the allowed size
        w, h = img.size
        scale = min(dpi / 96.0, limits.MAX_IMAGE_DIM / max(w, h), math.sqrt(limits.MAX_IMAGE_PIXELS / (w * h)))
        img = img.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
        return img


def _crop_photo(file_bytes: bytes, box: list) -> Image.Image:
    """
    Cut one region out of a photograph, with a margin around it. The box is in the pixels of the
    picture as a viewer shows it, so the camera's rotation flag is applied first.
    """
    img = ImageOps.exif_transpose(limits.open_image(file_bytes)).convert("RGBA")
    x1, y1, x2, y2 = [float(v) for v in box]
    pad = 0.35 * max(x2 - x1, y2 - y1)
    region = (
        max(0, int(x1 - pad)),
        max(0, int(y1 - pad)),
        min(img.width, int(x2 + pad)),
        min(img.height, int(y2 + pad)),
    )
    if region[2] <= region[0] or region[3] <= region[1]:
        raise HTTPException(status_code=400, detail="The crop box is outside the picture")
    face = img.crop(region)
    height = max(1, round(face.height * CROP_WIDTH / face.width))
    return face.resize((CROP_WIDTH, height), Image.LANCZOS)


def _overlay_watermark(img: Image.Image, watermark_text: str) -> Image.Image:
    """
    Tile the watermark diagonally across the image at low opacity,
    then add a corner stamp.
    """
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    try:
        font = ImageFont.truetype("DejaVuSans.ttf", WATERMARK_FONT_SIZE)
    except OSError:
        font = ImageFont.load_default()

    # Compute diagonal text bbox
    bbox = draw.textbbox((0, 0), watermark_text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    # Tile diagonally at -30 degrees
    step_x = text_w + 60
    step_y = text_h + 40
    angle = -30
    rads = math.radians(angle)

    for y_start in range(-h, h * 2, step_y):
        for x_start in range(-w, w * 2, step_x):
            txt_img = Image.new("RGBA", (text_w + 10, text_h + 10), (0, 0, 0, 0))
            txt_draw = ImageDraw.Draw(txt_img)
            txt_draw.text((5, 5), watermark_text, fill=(255, 0, 0, 255), font=font)
            rotated = txt_img.rotate(angle, expand=True)
            # The text's shape is the mask, so the opacity is applied once, not squared.
            overlay.paste((255, 0, 0, WATERMARK_OPACITY), (x_start, y_start), rotated.getchannel("A"))

    # Corner stamp (bottom-right, slightly more opaque)
    stamp = f"RESTRICTED COPY | {watermark_text.split(' | ')[0]}"
    try:
        small_font = ImageFont.truetype("DejaVuSans.ttf", 11)
    except OSError:
        small_font = ImageFont.load_default()
    stamp_bbox = draw.textbbox((0, 0), stamp, font=small_font)
    stamp_w = stamp_bbox[2] - stamp_bbox[0]
    stamp_h = stamp_bbox[3] - stamp_bbox[1]
    margin = 8
    draw.text(
        (w - stamp_w - margin, h - stamp_h - margin),
        stamp,
        fill=(180, 0, 0, 120),
        font=small_font,
    )

    combined = Image.alpha_composite(img, overlay)
    return combined.convert("RGB")


@router.post("/render")
async def render_page(
    body: dict,
    _key: str = Depends(verify_internal_key),
):
    """
    Render a single page of an evidence file as a watermarked PNG.
    Body: { storageKey, page, watermarkText, classification?, crop? }
    Returns: image/png bytes
    """
    storage_key = body.get("storageKey")
    page = int(body.get("page", 1))
    watermark_text = body.get("watermarkText", "CLASSIFIED")
    classification = body.get("classification", "ROUTINE")
    crop = body.get("crop")

    if not storage_key:
        raise HTTPException(status_code=400, detail="storageKey is required")

    # Infer mime type from key extension
    lower_key = storage_key.lower()
    if lower_key.endswith(".pdf"):
        mime_type = "application/pdf"
    elif lower_key.endswith((".txt", ".csv")):
        mime_type = "text/plain"
    elif lower_key.endswith(".json"):
        mime_type = "application/json"
    else:
        mime_type = "image/jpeg"

    dpi = RESTRICTED_DPI if classification == "RESTRICTED" else RENDER_DPI
    file_bytes = _fetch_from_s3(storage_key)
    if crop and mime_type != "image/jpeg":
        raise HTTPException(status_code=400, detail="Only a photograph can be cropped")
    pil_img = _crop_photo(file_bytes, crop) if crop else _rasterize_page(file_bytes, mime_type, page, dpi)
    watermarked = _overlay_watermark(pil_img, watermark_text)

    buf = io.BytesIO()
    watermarked.save(buf, format="PNG", optimize=True)
    buf.seek(0)
    return Response(
        content=buf.read(),
        media_type="image/png",
        headers={
            "Cache-Control": "no-store",
            "X-Watermark-Applied": "visible",
        },
    )
