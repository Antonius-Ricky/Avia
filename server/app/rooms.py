"""Room codes: the list a destination is chosen from and OCR text is checked against."""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from pathlib import Path

# The web app's zone registry is the single source of room codes.
DEFAULT_ROOMS_FILE = Path(__file__).resolve().parents[2] / "data" / "zones.json"

# Codes such as K1B, L1C, M3CD, LDA. Must match ROOM_CODE in src/lib/rooms.ts.
ROOM_CODE = re.compile(r"^(?:[A-Z]\d[A-Z]{1,2}|LD[AB])$")


def load_rooms(path: str | os.PathLike[str] | None = None) -> frozenset[str]:
    source = Path(path or os.environ.get("ROOMS_FILE") or DEFAULT_ROOMS_FILE)
    data = json.loads(source.read_text(encoding="utf-8-sig"))
    return frozenset(z["code"] for z in data["zones"] if ROOM_CODE.match(z["code"]))


@dataclass(frozen=True)
class TextBox:
    """One line of OCR text with its axis-aligned box in image pixels."""

    text: str
    score: float
    x0: float
    y0: float
    x1: float
    y1: float


@dataclass(frozen=True)
class Token:
    text: str
    score: float
    x0: float
    y0: float
    x1: float
    y1: float

    @property
    def cy(self) -> float:
        return (self.y0 + self.y1) / 2

    @property
    def height(self) -> float:
        return self.y1 - self.y0


def split_tokens(box: TextBox) -> list[Token]:
    """Split a text line into words, estimating each word's span from its character position."""
    text = box.text.upper()
    if not text:
        return []
    per_char = (box.x1 - box.x0) / len(text)
    return [
        Token(
            m.group(),
            box.score,
            box.x0 + m.start() * per_char,
            box.y0,
            box.x0 + m.end() * per_char,
            box.y1,
        )
        for m in re.finditer(r"[A-Z0-9|]+", text)
    ]


# Look-alike characters, corrected only where the code format says which kind belongs.
_TO_DIGIT = str.maketrans({"I": "1", "L": "1", "|": "1", "O": "0", "Z": "2"})
_TO_LETTER = str.maketrans({"1": "I", "0": "O", "8": "B", "5": "S"})


def match_room(token: str, rooms: frozenset[str]) -> str | None:
    if token in rooms:
        return token
    if len(token) < 3:
        return None
    for candidate in (
        token[0].translate(_TO_LETTER) + token[1].translate(_TO_DIGIT) + token[2:].translate(_TO_LETTER),
        token.translate(_TO_LETTER),  # LDA and LDB have no digit
    ):
        if candidate in rooms:
            return candidate
    return None


def is_near_miss(token: str, destination: str) -> bool:
    """True if the token is one edit away from the destination."""
    if abs(len(token) - len(destination)) > 1:
        return False
    if len(token) == len(destination):
        return sum(a != b for a, b in zip(token, destination)) == 1
    short, long = sorted((token, destination), key=len)
    return any(long[:i] + long[i + 1 :] == short for i in range(len(long)))
