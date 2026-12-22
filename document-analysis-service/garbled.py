"""
Pages whose text layer cannot be trusted. Police FIR printouts often embed a Hindi font without
saying which letter each shape is, so the text comes out as "(cid:123)" or as the wrong letters.
Such a page is read from its picture. Text in the other fonts of the page is right, and is kept: a
phone number copied from the file is better than one read from a picture.
"""
import re

UNMAPPED = re.compile(r"\(cid:\d+\)")
# One stray symbol, such as a bullet, does not spoil a page.
MIN_UNMAPPED = 5
MIN_SHARE = 0.01


def is_garbled(chars: list) -> bool:
    drawn = [char for char in chars if char["text"].strip()]
    unmapped = sum(1 for char in drawn if UNMAPPED.search(char["text"]))
    return unmapped >= MIN_UNMAPPED and unmapped >= MIN_SHARE * len(drawn)


def languages_of(chars: list):
    """The languages to read a garbled page in. Enough of its letters come through to show the
    script; asked for all four, the reader puts Gujarati words into Hindi text. None: cannot tell."""
    text = "".join(char["text"] for char in chars)
    hindi = sum("\u0900" <= c <= "\u097f" for c in text)
    gujarati = sum("\u0a80" <= c <= "\u0aff" for c in text)
    if hindi > 10 * gujarati:
        return "eng+hin+mar"
    if gujarati > 10 * hindi:
        return "eng+guj"
    return None


def _plain(text: str) -> bool:
    return text.isascii() and not UNMAPPED.search(text)


def _trusted(chars: list):
    """Tells the letters that can be believed. A font with one unreadable letter may name its others
    wrongly too, brackets and digits included."""
    broken = {char.get("fontname") for char in chars if UNMAPPED.search(char["text"])}
    return lambda char: _plain(char["text"]) and char.get("fontname") not in broken


def _centre(box: dict):
    return (box["x0"] + box["x1"]) / 2, (box["top"] + box["bottom"]) / 2


def _inside(point, box: dict) -> bool:
    return box["x0"] <= point[0] <= box["x1"] and box["top"] <= point[1] <= box["bottom"]


def merge_words(read: list, chars: list, layer_words: list) -> list:
    """The words read from the picture, corrected by the layer where the layer is plain English."""
    drawn = [(char, _centre(char)) for char in chars if char["text"].strip()]
    trusted = _trusted(chars)
    merged, covered = [], set()
    for word in read:
        under = [(i, char) for i, (char, centre) in enumerate(drawn) if _inside(centre, word)]
        text = word["text"]
        if under and all(trusted(char) for _, char in under):
            text = "".join(char["text"] for _, char in sorted(under, key=lambda item: item[1]["x0"]))
        covered.update(i for i, _ in under)
        merged.append({**word, "text": text})
    # A number the reader did not see at all is still in the layer.
    for word in layer_words:
        if not _plain(word["text"]) or not any(c.isdigit() for c in word["text"]):
            continue
        under = [i for i, (_, centre) in enumerate(drawn) if _inside(centre, word)]
        if all(trusted(drawn[i][0]) for i in under) and not covered.intersection(under):
            merged.append({key: word[key] for key in ("text", "x0", "top", "x1", "bottom")})
    return merged


def missed_cells(rows: list, words: list, chars: list) -> list:
    """Cells of a ruled table that have letters in the file but where the reader saw nothing."""
    missed = []
    for box in (box for row in rows for box in row if box is not None):
        cell = dict(zip(("x0", "top", "x1", "bottom"), box))
        if any(_inside(_centre(word), cell) for word in words):
            continue
        if any(char["text"].strip() and _inside(_centre(char), cell) for char in chars):
            missed.append(cell)
    return missed


def text_of(words: list) -> str:
    """Words in reading order, one line for each row of the page."""
    rows = []
    for word in sorted(words, key=lambda w: _centre(w)[1]):
        middle = _centre(word)[1]
        row = rows[-1] if rows else None
        height = word["bottom"] - word["top"]
        if row and middle - row["middle"] <= 0.5 * min(row["height"], height):
            row["words"].append(word)
            count = len(row["words"])
            row["middle"] += (middle - row["middle"]) / count
            row["height"] += (height - row["height"]) / count
        else:
            rows.append({"middle": middle, "height": height, "words": [word]})
    return "\n".join(" ".join(w["text"] for w in sorted(row["words"], key=lambda w: w["x0"])) for row in rows)


def fill_table(rows: list, words: list) -> list:
    """The cells of a ruled table, each a box or None, filled with the words that lie in them."""
    def cell_text(box):
        if box is None:
            return None
        x0, top, x1, bottom = box
        cell = {"x0": x0, "top": top, "x1": x1, "bottom": bottom}
        return text_of([word for word in words if _inside(_centre(word), cell)])

    return [[cell_text(box) for box in row] for row in rows]
