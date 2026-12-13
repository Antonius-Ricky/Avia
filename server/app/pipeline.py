"""Photo in, reading out."""

from __future__ import annotations

from typing import Callable, Protocol

import cv2
import numpy as np

from .arrows import Arrow, find_arrows
from .ocr import Line, skew_angle, to_boxes
from .pairing import Reading, decide

# Beyond this tilt it is unclear which way is "up", so the photo is left as it is.
MAX_DESKEW = 30.0


class Reader(Protocol):
    def read(self, image: np.ndarray) -> list[Line]: ...


def _deskew(image: np.ndarray, angle: float) -> tuple[np.ndarray, np.ndarray]:
    height, width = image.shape[:2]
    matrix = cv2.getRotationMatrix2D((width / 2, height / 2), angle, 1.0)
    rotated = cv2.warpAffine(image, matrix, (width, height), borderMode=cv2.BORDER_REPLICATE)
    return rotated, matrix


def read_sign(
    image: np.ndarray,
    destination: str,
    rooms: frozenset[str],
    reader: Reader,
    fallback: Callable[[np.ndarray], list[Arrow]] | None = None,
) -> Reading:
    lines = reader.read(image)
    matrix = None
    angle = skew_angle(lines)
    if 3.0 <= abs(angle) <= MAX_DESKEW:
        image, matrix = _deskew(image, angle)

    boxes = to_boxes(lines, matrix)
    arrows = find_arrows(image)
    reading = decide(destination, boxes, arrows, rooms)

    if fallback and reading.reason in ("no_arrow", "doubtful_arrow"):
        extra = fallback(image)
        # Where the model saw an arrow, drop the shape matcher's doubtful reading of it.
        kept = [a for a in arrows if not (a.doubtful and any(_covers(e, a) for e in extra))]
        kept += [e for e in extra if not any(_covers(e, a) for a in kept)]
        reading = decide(destination, boxes, kept, rooms)
    return reading


def _covers(a: Arrow, b: Arrow) -> bool:
    return a.x0 <= b.cx <= a.x1 and a.y0 <= b.cy <= a.y1
