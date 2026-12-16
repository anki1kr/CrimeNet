"""
How much one request may ask for. A small upload can declare a huge page or picture, so sizes
are read from headers and checked before anything is decoded or drawn.
"""
import io

from fastapi import HTTPException, UploadFile
from PIL import Image

MAX_UPLOAD_BYTES = 100 * 1024 * 1024
MAX_PDF_PAGES = 500
# A 50-megapixel phone photograph and an A1 drawing at 200 DPI both fit.
MAX_IMAGE_DIM = 12_000
MAX_IMAGE_PIXELS = 60_000_000

QPDF_TIMEOUT_SECONDS = 60
CONVERT_TIMEOUT_SECONDS = 60
OCR_TIMEOUT_SECONDS = 120
ANALYZE_TIMEOUT_SECONDS = 600


def check_bytes(size: int) -> None:
    if size > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"The file is larger than {MAX_UPLOAD_BYTES} bytes")


def read_upload(file: UploadFile) -> bytes:
    contents = file.file.read(MAX_UPLOAD_BYTES + 1)
    check_bytes(len(contents))
    return contents


def check_dimensions(width: float, height: float) -> None:
    if width > MAX_IMAGE_DIM or height > MAX_IMAGE_DIM or width * height > MAX_IMAGE_PIXELS:
        raise HTTPException(413, "The page or picture dimensions are larger than allowed")


def open_image(contents: bytes) -> Image.Image:
    """The picture with its size checked; its pixels are not decoded yet."""
    try:
        image = Image.open(io.BytesIO(contents))
    except Image.DecompressionBombError:
        raise HTTPException(413, "The page or picture dimensions are larger than allowed")
    except Exception:
        raise HTTPException(400, "Could not process image")
    check_dimensions(*image.size)
    return image
