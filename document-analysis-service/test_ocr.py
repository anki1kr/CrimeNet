import os

import pytest
import pytesseract
from PIL import Image, ImageDraw, ImageFont, features

import ocr
from conftest import encoded, page_of_text, plain_font

LANGUAGES = {"eng", "hin", "guj", "mar"}


def installed():
    try:
        return set(pytesseract.get_languages(config=""))
    except pytesseract.TesseractNotFoundError:
        return set()


def indic_font(size=36):
    """A font holding Devanagari and Gujarati, as installed in the image or on a workstation."""
    for names in (("Nirmala.ttc",), ("NotoSansDevanagari-Regular.ttf", "NotoSansGujarati-Regular.ttf")):
        try:
            return [ImageFont.truetype(name, size) for name in names]
        except OSError:
            continue
    return None


real_ocr = pytest.mark.skipif(not LANGUAGES <= installed(), reason="Tesseract language packs are not installed")


def read(client, headers, image):
    response = client.post("/analyze", headers=headers, files={"file": ("a.png", encoded(image), "image/png")})
    assert response.status_code == 200
    return response.json()["pages"][0]


def test_the_image_installs_the_language_packs():
    with open(os.path.join(os.path.dirname(__file__), "Dockerfile")) as dockerfile:
        text = dockerfile.read()
    assert all(f"tesseract-ocr-{language}" in text for language in LANGUAGES)


def test_all_four_languages_are_asked_for_english_first(client, headers, monkeypatch):
    asked = []

    def fake(image, lang, **kwargs):
        asked.append((lang, kwargs["timeout"]))
        return {"text": ["one", "", "two"], "conf": [90, -1, 70], "block_num": [1, 1, 1],
                "par_num": [1, 1, 1], "line_num": [1, 1, 2]}

    monkeypatch.setattr(pytesseract, "get_languages", lambda config="": sorted(LANGUAGES))
    monkeypatch.setattr(pytesseract, "image_to_data", fake)
    monkeypatch.setattr(ocr, "_checked", set())
    page = read(client, headers, Image.new("RGB", (100, 100), "white"))
    assert asked[0][0] == "eng+hin+guj+mar" and asked[0][1] > 0
    assert page["text"] == "one\ntwo"
    assert page["confidence"] == pytest.approx(0.8)


def test_a_missing_language_is_reported_not_skipped(client, headers, monkeypatch):
    monkeypatch.setattr(pytesseract, "get_languages", lambda config="": ["eng"])
    monkeypatch.setattr(ocr, "_checked", set())
    response = client.post("/analyze", headers=headers,
                           files={"file": ("a.png", encoded(Image.new("RGB", (100, 100))), "image/png")})
    assert response.status_code == 503
    assert "guj, hin, mar" in response.json()["detail"]


@real_ocr
def test_reads_english_text_and_long_numbers(client, headers):
    lines = ["Account 00912345678012 and mobile 9876543210", "Paid 1,25,500.50 on 12-05-2023"]
    text = read(client, headers, page_of_text(lines, plain_font()))["text"]
    for number in ("00912345678012", "9876543210", "1,25,500.50", "12-05-2023"):
        assert number in text


@real_ocr
def test_reads_a_ruled_table(client, headers):
    image = Image.new("RGB", (1400, 400), "white")
    draw = ImageDraw.Draw(image)
    rows = [["Date", "Account", "Amount"], ["12-05-2023", "50100234567891", "45,000.00"],
            ["13-05-2023", "00912345678012", "780.00"]]
    for r, row in enumerate(rows):
        for c, cell in enumerate(row):
            x, y = 40 + c * 440, 40 + r * 90
            draw.rectangle([x, y, x + 440, y + 90], outline="black", width=2)
            draw.text((x + 20, y + 20), cell, font=plain_font(32), fill="black")
    text = read(client, headers, image)["text"]
    for row in rows:
        for cell in row:
            assert cell in text


@real_ocr
@pytest.mark.skipif(not (indic_font() and features.check("raqm")), reason="no Indic font or text shaping")
@pytest.mark.parametrize("sentence, gujarati", [
    ("आरोपी रमेश कुमार बाजार के पास देखा गया।", False),
    ("આરોપી રમેશ પટેલ બજાર પાસે જોવા મળ્યો હતો.", True),
    ("आरोपी रमेश पाटील बाजाराजवळ आढळला होता.", False),
], ids=["hindi", "gujarati", "marathi"])
def test_reads_indian_languages(client, headers, sentence, gujarati):
    fonts = indic_font()
    font = fonts[-1] if gujarati else fonts[0]
    text = read(client, headers, page_of_text([sentence], font, (1400, 160)))["text"]
    words = sentence.rstrip("।.").split()
    assert sum(word in text for word in words) >= len(words) - 1
