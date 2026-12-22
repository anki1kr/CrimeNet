"""
Reads text from pictures of pages with Tesseract, in English, Hindi, Gujarati and Marathi.
"""
import os

import pytesseract
from fastapi import HTTPException
from PIL import Image, ImageOps

# English stays first. With Hindi first, ASCII digits are read wrongly and most table cells
# of account and telephone numbers are lost.
OCR_LANGUAGES = os.environ.get("OCR_LANGUAGES", "eng+hin+guj+mar")

_checked = set()


def require_languages() -> None:
    """Refuses to read when a language is missing: the page would come out as nonsense."""
    if OCR_LANGUAGES in _checked:
        return
    try:
        installed = set(pytesseract.get_languages(config=""))
    except pytesseract.TesseractNotFoundError:
        raise HTTPException(503, "OCR is not configured: Tesseract is not installed")
    missing = sorted(set(OCR_LANGUAGES.split("+")) - installed)
    if missing:
        raise HTTPException(503, f"OCR is not configured: no language data for {', '.join(missing)}")
    _checked.add(OCR_LANGUAGES)


def _upright_on_white(image: Image.Image) -> Image.Image:
    image = ImageOps.exif_transpose(image)
    if image.mode in ("RGBA", "LA") or "transparency" in image.info:
        layer = image.convert("RGBA")
        image = Image.alpha_composite(Image.new("RGBA", layer.size, "white"), layer)
    return image.convert("RGB")


def _read(image: Image.Image, timeout: float, languages: str = None, config: str = "") -> dict:
    require_languages()
    try:
        return pytesseract.image_to_data(
            _upright_on_white(image),
            lang=languages or OCR_LANGUAGES,
            config=config,
            output_type=pytesseract.Output.DICT,
            timeout=timeout,
        )
    except RuntimeError as error:
        if "timeout" in str(error).lower():
            raise HTTPException(504, "Reading the page took too long")
        raise


# Tesseract's mode for one block of text, for a piece cut out of a page.
ONE_BLOCK = "--psm 6"


def read_words(image: Image.Image, timeout: float, languages: str = None, config: str = ""):
    """(words, confidence). Each word has its text and its box in pixels: x0, top, x1, bottom."""
    data, words, scores = _read(image, timeout, languages, config), [], []
    for i, word in enumerate(data["text"]):
        word, score = str(word).strip(), float(data["conf"][i])
        if not word or score < 0:
            continue
        x0, top = data["left"][i], data["top"][i]
        words.append({"text": word, "x0": x0, "top": top, "x1": x0 + data["width"][i], "bottom": top + data["height"][i]})
        scores.append(score / 100)
    return words, (sum(scores) / len(scores) if scores else None)


def read_image(image: Image.Image, timeout: float):
    """(text, confidence): how sure the reader was, 0 to 1, or None when it found nothing."""
    data = _read(image, timeout)
    lines, scores = {}, []
    for i, word in enumerate(data["text"]):
        word, score = str(word).strip(), float(data["conf"][i])
        if not word or score < 0:
            continue
        line = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        lines.setdefault(line, []).append(word)
        scores.append(score / 100)

    text = "\n".join(" ".join(words) for words in lines.values())
    return text, (sum(scores) / len(scores) if scores else None)
