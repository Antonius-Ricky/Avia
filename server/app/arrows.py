"""Arrow detection by shape matching.

Every dark-on-light and light-on-dark blob is scaled into a small square and
compared, by overlap, with rendered arrows of several styles in eight
directions. The best template gives both "is this an arrow" and its direction.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import cv2
import numpy as np

# Degrees anticlockwise from "right", as seen on screen.
DIRECTIONS = {
    "right": 0,
    "up-right": 45,
    "up": 90,
    "up-left": 135,
    "left": 180,
    "down-left": 225,
    "down": 270,
    "down-right": 315,
}

# Tuned on the synthetic signs in tests/. Re-check against real photos.
CONFIDENT_SCORE = 0.80
DOUBTFUL_SCORE = 0.68
DIRECTION_MARGIN = 0.05

_SIZE = 64
_INNER = 56
_CANVAS = 400


@dataclass(frozen=True)
class Arrow:
    direction: str
    score: float
    doubtful: bool
    x0: float
    y0: float
    x1: float
    y1: float

    @property
    def cx(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def cy(self) -> float:
        return (self.y0 + self.y1) / 2


def _normalise(mask: np.ndarray) -> np.ndarray | None:
    """Crop to the shape and centre it in a square, keeping its aspect ratio."""
    points = cv2.findNonZero(mask)
    if points is None:
        return None
    x, y, w, h = cv2.boundingRect(points)
    scale = _INNER / max(w, h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    resized = cv2.resize(mask[y : y + h, x : x + w], (nw, nh), interpolation=cv2.INTER_AREA)
    out = np.zeros((_SIZE, _SIZE), np.uint8)
    out[(_SIZE - nh) // 2 : (_SIZE - nh) // 2 + nh, (_SIZE - nw) // 2 : (_SIZE - nw) // 2 + nw] = resized
    return out > 127


def _block_arrow(length: float, head: float, shaft: float) -> np.ndarray:
    """Solid right arrow. Head width is 100; `head` and `shaft` are fractions."""
    width = 100.0
    total = width * length
    neck = total * (1 - head)
    half = width * shaft / 2
    points = np.array(
        [[0, -half], [neck, -half], [neck, -width / 2], [total, 0], [neck, width / 2], [neck, half], [0, half]]
    )
    points += [(_CANVAS - total) / 2, _CANVAS / 2]
    canvas = np.zeros((_CANVAS, _CANVAS), np.uint8)
    cv2.fillPoly(canvas, [points.astype(np.int32)], 255)
    return canvas


def _stroke_arrow(length: float, stroke: int, barb: float) -> np.ndarray:
    """Right arrow drawn with lines: a shaft and an open chevron head."""
    total = int(100 * length)
    left, mid = (_CANVAS - total) // 2, _CANVAS // 2
    tip = (left + total, mid)
    back = int(tip[0] - 100 * barb)
    canvas = np.zeros((_CANVAS, _CANVAS), np.uint8)
    cv2.line(canvas, (left, mid), tip, 255, stroke)
    cv2.line(canvas, (back, mid - int(100 * barb)), tip, 255, stroke)
    cv2.line(canvas, (back, mid + int(100 * barb)), tip, 255, stroke)
    return canvas


@lru_cache(maxsize=1)
def _templates() -> tuple[np.ndarray, list[str]]:
    shapes = [
        _block_arrow(length, head, shaft)
        for length in (0.8, 1.0, 1.25, 1.6, 2.1)
        for head in (0.35, 0.47, 0.6)
        for shaft in (0.22, 0.36, 0.5)
    ]
    shapes += [
        _stroke_arrow(length, stroke, barb)
        for length in (0.9, 1.2, 1.6)
        for stroke in (14, 22, 30)
        for barb in (0.35, 0.5)
    ]
    masks, names = [], []
    centre = (_CANVAS / 2, _CANVAS / 2)
    for name, angle in DIRECTIONS.items():
        rotation = cv2.getRotationMatrix2D(centre, angle, 1.0)
        for shape in shapes:
            rotated = cv2.warpAffine(shape, rotation, (_CANVAS, _CANVAS))
            masks.append(_normalise(rotated).ravel())
            names.append(name)
    return np.array(masks), names


def classify(mask: np.ndarray) -> tuple[str, float, bool] | None:
    """Return (direction, score, doubtful) for a binary shape, or None if it is not arrow-like."""
    shape = _normalise(mask)
    if shape is None:
        return None
    templates, names = _templates()
    flat = shape.ravel()
    overlap = np.count_nonzero(templates & flat, axis=1) / np.count_nonzero(templates | flat, axis=1)
    best = int(overlap.argmax())
    score, direction = float(overlap[best]), names[best]
    if score < DOUBTFUL_SCORE:
        return None
    runner_up = max(float(s) for s, n in zip(overlap, names) if n != direction)
    doubtful = score < CONFIDENT_SCORE or score - runner_up < DIRECTION_MARGIN
    return direction, score, doubtful


def _binary_images(gray: np.ndarray):
    block = max(31, (min(gray.shape) // 8) | 1)
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    for mode in (cv2.THRESH_BINARY, cv2.THRESH_BINARY_INV):
        yield cv2.threshold(blurred, 0, 255, mode | cv2.THRESH_OTSU)[1]
        yield cv2.adaptiveThreshold(blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, mode, block, 7)


def _overlaps(a: Arrow, b: Arrow) -> bool:
    w = min(a.x1, b.x1) - max(a.x0, b.x0)
    h = min(a.y1, b.y1) - max(a.y0, b.y0)
    if w <= 0 or h <= 0:
        return False
    smaller = min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))
    return w * h > 0.5 * smaller


def find_arrows(image: np.ndarray) -> list[Arrow]:
    """Find arrows in a BGR or greyscale image."""
    gray = image if image.ndim == 2 else cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    height, width = gray.shape
    min_side = max(12, min(height, width) * 0.015)
    max_area = height * width * 0.25

    found: list[Arrow] = []
    for binary in _binary_images(gray):
        contours, _ = cv2.findContours(binary, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        for contour in contours:
            x, y, w, h = cv2.boundingRect(contour)
            if min(w, h) < min_side or w * h > max_area or not 0.3 <= w / h <= 3.3:
                continue
            area = cv2.contourArea(contour)
            hull_area = cv2.contourArea(cv2.convexHull(contour))
            # Arrows are notched: reject convex blobs (squares, circles, triangles).
            if hull_area == 0 or not 0.3 <= area / hull_area <= 0.92:
                continue
            filled = np.zeros((h, w), np.uint8)
            cv2.drawContours(filled, [contour], -1, 255, cv2.FILLED, offset=(-x, -y))
            # Arrows are solid: reject outlines with holes, such as A, B or a ring.
            inked = cv2.countNonZero(cv2.bitwise_and(filled, binary[y : y + h, x : x + w]))
            if inked < 0.85 * cv2.countNonZero(filled):
                continue
            result = classify(filled)
            if result:
                direction, score, doubtful = result
                found.append(Arrow(direction, score, doubtful, x, y, x + w, y + h))

    # The same arrow shows up in several binary images; keep its best reading.
    found.sort(key=lambda a: a.score, reverse=True)
    kept: list[Arrow] = []
    for arrow in found:
        if not any(_overlaps(arrow, other) for other in kept):
            kept.append(arrow)
    return kept
