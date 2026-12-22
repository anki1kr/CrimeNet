"""
Draws a page of a plain-text evidence file, so it can be watermarked like a scan.
Latin and Devanagari are drawn with their own fonts, run by run, because one font
does not hold both.
"""
import json

from PIL import Image, ImageDraw, ImageFont

PAGE_WIDTH_IN, PAGE_HEIGHT_IN, MARGIN_IN = 8.27, 11.69, 0.7
FONT_PT = 11
LATIN_FONT = "DejaVuSans.ttf"
DEVANAGARI_FONT = "NotoSansDevanagari-Regular.ttf"


def _decode(data: bytes) -> str:
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", errors="replace")


def readable_json(data: bytes) -> bytes:
    """A JSON export laid out one field per line, so a file saved on one line can be read on a page."""
    try:
        parsed = json.loads(_decode(data))
    except ValueError:
        return data
    return json.dumps(parsed, indent=2, ensure_ascii=False).encode("utf-8")


def _font(name: str, size: int):
    try:
        return ImageFont.truetype(name, size)
    except OSError:
        return ImageFont.load_default(size)


def _is_devanagari(char: str) -> bool:
    return "ऀ" <= char <= "ॿ" or char in "‌‍"


def _runs(line: str):
    """The line cut where the script changes. Spaces stay with the run they follow."""
    start, devanagari = 0, False
    for i, char in enumerate(line):
        if char == " ":
            continue
        kind = _is_devanagari(char)
        if kind != devanagari:
            if i > start:
                yield line[start:i], devanagari
            start, devanagari = i, kind
    if start < len(line):
        yield line[start:], devanagari


def _width(line: str, fonts) -> float:
    return sum(fonts[devanagari].getlength(run) for run, devanagari in _runs(line))


def _wrap(text: str, fonts, limit: int):
    for paragraph in text.replace("\t", "    ").splitlines() or [""]:
        # Leading spaces are kept on the first line, so nesting in a laid-out export still shows.
        body = paragraph.lstrip(" ")
        indent = paragraph[: len(paragraph) - len(body)]
        line = ""
        for word in body.split(" "):
            candidate = f"{line} {word}" if line else indent + word
            if _width(candidate, fonts) <= limit:
                line = candidate
                continue
            if line:
                yield line
            # A single word wider than the page is cut.
            while word and _width(word, fonts) > limit:
                cut = len(word)
                while cut > 1 and _width(word[:cut], fonts) > limit:
                    cut -= 1
                yield word[:cut]
                word = word[cut:]
            line = word
        yield line


def render_text_page(data: bytes, page: int, dpi: int) -> Image.Image:
    size = round(FONT_PT * dpi / 72)
    width, height = round(PAGE_WIDTH_IN * dpi), round(PAGE_HEIGHT_IN * dpi)
    margin = round(MARGIN_IN * dpi)
    step = round(size * 1.6)
    fonts = {False: _font(LATIN_FONT, size), True: _font(DEVANAGARI_FONT, size)}

    lines = list(_wrap(_decode(data), fonts, width - 2 * margin))
    per_page = (height - 2 * margin) // step
    last = max(0, (len(lines) - 1) // per_page)
    index = min(max(0, page - 1), last)

    image = Image.new("RGBA", (width, height), "white")
    draw = ImageDraw.Draw(image)
    for row, line in enumerate(lines[index * per_page:(index + 1) * per_page]):
        x = margin
        for run, devanagari in _runs(line):
            draw.text((x, margin + row * step), run, font=fonts[devanagari], fill="black")
            x += fonts[devanagari].getlength(run)
    return image
