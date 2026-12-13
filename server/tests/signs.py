"""Draws synthetic direction signs. These check the logic; they are not real photos."""

from __future__ import annotations

import cv2
import numpy as np

from app.arrows import DIRECTIONS

WHITE, NAVY = (255, 255, 255), (80, 40, 10)


def arrow_polygon(direction: str, cx: float, cy: float, size: float) -> np.ndarray:
    half, shaft, head = size / 2, size * 0.16, size * 0.45
    points = np.array(
        [[-half, -shaft], [half - head, -shaft], [half - head, -size * 0.4], [half, 0],
         [half - head, size * 0.4], [half - head, shaft], [-half, shaft]]
    )
    angle = np.radians(-DIRECTIONS[direction])  # image y grows downwards
    turn = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]])
    return (points @ turn.T + [cx, cy]).astype(np.int32)


def draw_sign(rows: list[tuple[str | None, str]], fg=WHITE, bg=NAVY) -> np.ndarray:
    """Each row is (direction of the arrow or None, text), arrow on the left."""
    image = np.full((150 * len(rows) + 100, 900, 3), bg, np.uint8)
    for index, (direction, text) in enumerate(rows):
        cy = 125 + 150 * index
        if direction:
            cv2.fillPoly(image, [arrow_polygon(direction, 140, cy, 100)], fg, cv2.LINE_AA)
        cv2.putText(image, text, (280, cy + 30), cv2.FONT_HERSHEY_SIMPLEX, 3, fg, 7, cv2.LINE_AA)
    return image


def tilt(image: np.ndarray, degrees: float) -> np.ndarray:
    height, width = image.shape[:2]
    matrix = cv2.getRotationMatrix2D((width / 2, height / 2), degrees, 0.85)
    return cv2.warpAffine(image, matrix, (width, height), borderValue=(150, 150, 150))
