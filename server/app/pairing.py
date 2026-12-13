"""Find the destination on the sign and the arrow that belongs to it.

The rule throughout: a doubtful room or arrow gives "unsure", never a guess.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from .arrows import Arrow
from .rooms import TextBox, Token, is_near_miss, match_room, split_tokens

MIN_TEXT_SCORE = 0.75
# A second arrow this close to as near as the first makes the pairing ambiguous.
AMBIGUOUS_GAP_RATIO = 1.3


@dataclass(frozen=True)
class Reading:
    status: str  # found | unsure | not_found | unreadable
    room: str
    direction: str | None = None
    reason: str | None = None
    rooms_seen: list[str] = field(default_factory=list)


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


def _pair(token: Token, arrows: list[Arrow]) -> tuple[str | None, str | None]:
    """Return (direction, None) or (None, reason it is doubtful)."""
    row = sorted((a for a in arrows if _same_row(token, a)), key=lambda a: _gap(token, a))
    if not row:
        return None, "no_arrow"
    nearest = row[0]
    if nearest.doubtful:
        return None, "doubtful_arrow"
    limit = _gap(token, nearest) * AMBIGUOUS_GAP_RATIO + token.height * 0.5
    if any(a.direction != nearest.direction and _gap(token, a) <= limit for a in row[1:]):
        return None, "two_arrows"
    return nearest.direction, None


def decide(destination: str, boxes: list[TextBox], arrows: list[Arrow], rooms: frozenset[str]) -> Reading:
    words = [t for box in boxes for t in split_tokens(box) if len(t.text) >= 2]
    matches = [(match_room(word.text, rooms), word) for word in words]
    seen = sorted({code for code, _ in matches if code})
    hits = [word for code, word in matches if code == destination]

    def reply(status: str, direction: str | None = None, reason: str | None = None) -> Reading:
        return Reading(status, destination, direction, reason, seen)

    if not hits:
        if any(code is None and is_near_miss(word.text, destination) for code, word in matches):
            return reply("unsure", reason="unclear_room")
        return reply("not_found" if seen else "unreadable")

    if any(hit.score < MIN_TEXT_SCORE for hit in hits):
        return reply("unsure", reason="unclear_room")

    arrows = [a for a in arrows if not _inside_word(a, words)]
    paired = [_pair(hit, arrows) for hit in hits]
    for _, reason in paired:
        if reason:
            return reply("unsure", reason=reason)
    directions = {direction for direction, _ in paired}
    if len(directions) > 1:
        return reply("unsure", reason="conflict")
    return reply("found", directions.pop())
