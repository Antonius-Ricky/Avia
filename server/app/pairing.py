"""Turn the text and arrows found in a picture into the lines to read out.

The rule throughout: a doubtful code is left out and a doubtful arrow is
reported as unsure. A direction is never guessed.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .arrows import Arrow
from .rooms import TextBox, Token, match_room, split_tokens

# Room codes are checked against the room list, so they need less certainty
# than other words, which nothing can check.
MIN_CODE_SCORE = 0.75
MIN_WORD_SCORE = 0.90
# A second arrow this close to as near as the first makes the pairing ambiguous.
AMBIGUOUS_GAP_RATIO = 1.3
# Enough for a direction sign, without reading a whole poster aloud.
MAX_ITEMS = 8


@dataclass(frozen=True)
class Item:
    label: str
    kind: str  # room | text
    direction: str | None = None
    unsure: bool = False  # there may be an arrow, but which way is not certain


def _inside_word(arrow: Arrow, words: list[Token]) -> bool:
    """True if the shape sits within a word, so it is a letter and not an arrow."""
    for word in words:
        margin = (word.x1 - word.x0) / len(word.text) / 2
        if word.x0 + margin < arrow.cx < word.x1 - margin and word.y0 < arrow.cy < word.y1:
            return True
    return False


def _same_row(token: Token, arrow: Arrow) -> bool:
    pad = token.height * 0.25
    return arrow.y0 - pad <= token.cy <= arrow.y1 + pad or token.y0 - pad <= arrow.cy <= token.y1 + pad


def _gap(token: Token, arrow: Arrow) -> float:
    return max(0.0, arrow.x0 - token.x1, token.x0 - arrow.x1)


def _pair(token: Token, arrows: list[Arrow]) -> tuple[str | None, bool]:
    """Return (direction, unsure) from the nearest arrow in the token's row."""
    row = sorted((a for a in arrows if _same_row(token, a)), key=lambda a: _gap(token, a))
    if not row:
        return None, False
    nearest = row[0]
    if nearest.doubtful:
        return None, True
    limit = _gap(token, nearest) * AMBIGUOUS_GAP_RATIO + token.height * 0.5
    if any(a.direction != nearest.direction and _gap(token, a) <= limit for a in row[1:]):
        return None, True
    return nearest.direction, False


def read_lines(boxes: list[TextBox], arrows: list[Arrow], rooms: frozenset[str]) -> list[Item]:
    """Room codes and other words with their arrows, top to bottom."""
    words = [t for box in boxes for t in split_tokens(box) if len(t.text) >= 2]
    arrows = [a for a in arrows if not _inside_word(a, words)]

    found: list[tuple[float, float, Item]] = []

    def add(label: str, kind: str, token: Token) -> None:
        direction, unsure = _pair(token, arrows)
        found.append((token.cy, token.x0, Item(label, kind, direction, unsure)))

    for box in boxes:
        codes = [(code, t) for t in split_tokens(box) if (code := match_room(t.text, rooms))]
        for code, token in codes:
            if token.score >= MIN_CODE_SCORE:
                add(code, "room", token)
        if codes:
            continue
        # Drop arrow characters the OCR may have read as punctuation.
        label = re.sub(r"^[^\w]+|[^\w)]+$", "", box.text)
        if box.score >= MIN_WORD_SCORE and sum(c.isalnum() for c in label) >= 3 and any(map(str.isalpha, label)):
            add(label, "text", Token(label, box.score, box.x0, box.y0, box.x1, box.y1))

    items: dict[str, Item] = {}
    for _, _, item in sorted(found, key=lambda entry: entry[:2]):
        earlier = items.get(item.label)
        if earlier is None:
            items[item.label] = item
        elif earlier.direction != item.direction:
            # Listed twice with different arrows.
            items[item.label] = Item(item.label, item.kind, None, True)
    return list(items.values())[:MAX_ITEMS]
