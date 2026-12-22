"""Text and tables from a PDF or a picture, within the limits of one request."""
import logging
import os
import subprocess
import tempfile
import time
from collections import deque
from concurrent.futures import ThreadPoolExecutor

import pdfplumber
from fastapi import HTTPException

import limits
from PIL import ImageOps

from garbled import fill_table, is_garbled, languages_of, merge_words, missed_cells, text_of
from ocr import ONE_BLOCK, read_image, read_words

logger = logging.getLogger(__name__)

OCR_DPI = 200
# Table cells of one page that are read again on their own.
MAX_CELLS = 60
# Pages read from their picture at the same time. Each takes one processor core.
OCR_WORKERS = max(1, min(4, os.cpu_count() or 1))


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


def _picture(page):
    limits.check_dimensions(page.width * OCR_DPI / 72, page.height * OCR_DPI / 72)
    return page.to_image(resolution=OCR_DPI).original


def _time_left(deadline: float) -> float:
    left = deadline - time.monotonic()
    if left <= 0:
        raise HTTPException(504, "Reading the PDF took too long")
    return min(limits.OCR_TIMEOUT_SECONDS, max(1, left))


def _read_scan(picture, tables: list, layer_text: str, deadline: float):
    text, confidence = read_image(picture, _time_left(deadline))
    return text or layer_text, tables, confidence


def _on_page(words: list, x: float = 0, y: float = 0) -> list:
    """Boxes in points on the page, from boxes in pixels of a picture whose corner is at x, y."""
    scale = 72 / OCR_DPI
    return [
        {"text": w["text"], "x0": x + w["x0"] * scale, "x1": x + w["x1"] * scale,
         "top": y + w["top"] * scale, "bottom": y + w["bottom"] * scale}
        for w in words
    ]


def _read_cell(picture, cell: dict, languages, deadline: float) -> list:
    scale, inset = OCR_DPI / 72, 1  # the ruled line itself is left out
    box = [round(v * scale) for v in (cell["x0"] + inset, cell["top"] + inset, cell["x1"] - inset, cell["bottom"] - inset)]
    if box[2] - box[0] < 10 or box[3] - box[1] < 10:
        return []
    # Letters that touch the edge of a picture are often lost.
    piece = ImageOps.expand(picture.crop(box).convert("RGB"), border=20, fill="white")
    words, _ = read_words(piece, _time_left(deadline), languages, ONE_BLOCK)
    return _on_page(words, (box[0] - 20) / scale, (box[1] - 20) / scale)


def _read_garbled(picture, table_rows: list, chars: list, layer_words: list, deadline: float):
    languages = languages_of(chars)
    words, confidence = read_words(picture, _time_left(deadline), languages)
    read = _on_page(words)
    # In a table the reader can pass over a whole row; the file shows that something is there.
    missed = [cell for rows in table_rows for cell in missed_cells(rows, read, chars)]
    for cell in missed[:MAX_CELLS]:
        read += _read_cell(picture, cell, languages, deadline)
    merged = merge_words(read, chars, layer_words)
    return text_of(merged), [fill_table(rows, merged) for rows in table_rows], confidence


def _start_page(page, number: int, deadline: float, pool: ThreadPoolExecutor):
    """Reads what the file says at once, and leaves reading a picture to the pool. The PDF library
    is not safe to use from two threads, so everything taken from it is taken here."""
    text = page.extract_text() or ""
    result = {"pageNumber": number, "text": text, "tables": [], "pageClass": "text", "confidence": None, "quality": {"dpi": OCR_DPI}}
    if is_garbled(page.chars):
        # The class stays "scan": like a scan, this text was read from a picture and can hold mistakes.
        result["pageClass"] = "scan"
        rows = [[row.cells for row in table.rows] for table in page.find_tables()]
        return result, pool.submit(_read_garbled, _picture(page), rows, page.chars, page.extract_words(), deadline)
    result["tables"] = page.extract_tables() or []
    if len(text.strip()) > 50:
        return result, None
    result["pageClass"] = "scan"
    return result, pool.submit(_read_scan, _picture(page), result["tables"], text, deadline)


def _finish_page(result: dict, reading) -> dict:
    if reading is not None:
        result["text"], result["tables"], result["confidence"] = reading.result()
    return result


def _read_pages(pdf, deadline: float) -> list:
    pages, waiting = [], deque()
    with ThreadPoolExecutor(OCR_WORKERS) as pool:
        try:
            for number, page in enumerate(pdf.pages, start=1):
                _time_left(deadline)
                waiting.append(_start_page(page, number, deadline, pool))
                page.close()
                # A long scan is not held in memory as pictures all at once.
                while len(waiting) > 2 * OCR_WORKERS:
                    pages.append(_finish_page(*waiting.popleft()))
            while waiting:
                pages.append(_finish_page(*waiting.popleft()))
        except BaseException:
            pool.shutdown(wait=False, cancel_futures=True)
            raise
    return pages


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
                pages = _read_pages(pdf, deadline)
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
