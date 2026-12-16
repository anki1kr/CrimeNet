"""Text and tables from a PDF or a picture, within the limits of one request."""
import logging
import os
import subprocess
import tempfile
import time

import pdfplumber
from fastapi import HTTPException

import limits
from ocr import read_image

logger = logging.getLogger(__name__)

OCR_DPI = 200


def decrypt_pdf(source: str, target: str, password: str) -> None:
    """The password goes to qpdf on standard input: a command line can be read by other processes."""
    if any(char in password for char in "\r\n\0"):
        raise HTTPException(400, "The PDF password contains characters that cannot be used")
    try:
        result = subprocess.run(
            ["qpdf", "--password-file=-", "--decrypt", source, target],
            input=(password + "\n").encode("utf-8"),
            capture_output=True,
            timeout=limits.QPDF_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        raise HTTPException(503, "PDF decryption is not configured: qpdf is not installed")
    except subprocess.TimeoutExpired:
        raise HTTPException(504, "Decrypting the PDF took too long")
    # qpdf exits with 3 when it wrote the file but had warnings about it.
    if result.returncode not in (0, 3):
        raise HTTPException(422, "Could not decrypt the PDF: the password is wrong or the file is damaged")


def _read_page(page, number: int, deadline: float) -> dict:
    text = page.extract_text() or ""
    tables = page.extract_tables() or []
    page_class = "text" if len(text.strip()) > 50 else "scan"
    confidence = None

    # Page-level OCR if needed
    if page_class == "scan":
        limits.check_dimensions(page.width * OCR_DPI / 72, page.height * OCR_DPI / 72)
        picture = page.to_image(resolution=OCR_DPI).original
        read, confidence = read_image(picture, min(limits.OCR_TIMEOUT_SECONDS, max(1, deadline - time.monotonic())))
        text = read or text

    return {
        "pageNumber": number,
        "text": text,
        "tables": tables,
        "pageClass": page_class,
        "confidence": confidence,
        "quality": {"dpi": OCR_DPI},
    }


def analyze_pdf(contents: bytes, password) -> dict:
    deadline = time.monotonic() + limits.ANALYZE_TIMEOUT_SECONDS
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "input.pdf")
        with open(path, "wb") as out:
            out.write(contents)
        if password:
            decrypted = os.path.join(folder, "decrypted.pdf")
            decrypt_pdf(path, decrypted, password)
            path = decrypted

        try:
            pdf = pdfplumber.open(path)
        except Exception:
            raise HTTPException(422, "Could not read the PDF: it is damaged or needs a password")

        try:
            with pdf:
                if len(pdf.pages) > limits.MAX_PDF_PAGES:
                    raise HTTPException(413, f"The PDF has more than {limits.MAX_PDF_PAGES} pages")
                pages = []
                for number, page in enumerate(pdf.pages, start=1):
                    if time.monotonic() > deadline:
                        raise HTTPException(504, "Reading the PDF took too long")
                    pages.append(_read_page(page, number, deadline))
        except HTTPException:
            raise
        except Exception as error:
            # The message can quote the document, so only the kind of failure is logged.
            logger.error("PDF analysis failed: %s", type(error).__name__)
            raise HTTPException(500, "Could not analyze the PDF")
    return {"pages": pages, "totalPages": len(pages)}


def analyze_image(contents: bytes) -> dict:
    image = limits.open_image(contents)
    try:
        text, confidence = read_image(image, limits.OCR_TIMEOUT_SECONDS)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400, "Could not process image")
    return {"pages": [{
        "pageNumber": 1,
        "text": text,
        "tables": [],
        "pageClass": "scan",
        "confidence": confidence,
        "quality": {},
    }], "totalPages": 1}
