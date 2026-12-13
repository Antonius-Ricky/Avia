"""PaddleOCR wrapper. Imported lazily so the pairing logic can be tested without it."""

from __future__ import annotations

import math
import statistics

import numpy as np

from .rooms import TextBox

# A quadrilateral of four (x, y) corners, clockwise from top left, with its text and score.
Line = tuple[str, float, np.ndarray]


class PaddleReader:
    def __init__(self) -> None:
        from paddleocr import PaddleOCR

        self._ocr = PaddleOCR(
            text_detection_model_name="PP-OCRv5_mobile_det",
            text_recognition_model_name="en_PP-OCRv5_mobile_rec",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            # PaddlePaddle's oneDNN path crashes on some Windows CPU builds.
            enable_mkldnn=False,
        )

    def read(self, image: np.ndarray) -> list[Line]:
        result = self._ocr.predict(image)[0]
        return [
            (text, float(score), np.asarray(poly, dtype=float))
            for text, score, poly in zip(result["rec_texts"], result["rec_scores"], result["rec_polys"])
        ]


def skew_angle(lines: list[Line]) -> float:
    """Median tilt of the text lines in degrees; positive means the right side is lower."""
    angles = []
    for _, _, poly in lines:
        dx, dy = poly[1] - poly[0]
        if math.hypot(dx, dy) > 1.5 * math.hypot(*(poly[3] - poly[0])):  # near-square boxes give noisy angles
            angles.append(math.degrees(math.atan2(dy, dx)))
    return statistics.median(angles) if angles else 0.0


def to_boxes(lines: list[Line], rotation: np.ndarray | None = None) -> list[TextBox]:
    """Axis-aligned boxes, optionally after applying a 2x3 rotation matrix."""
    boxes = []
    for text, score, poly in lines:
        if rotation is not None:
            poly = poly @ rotation[:, :2].T + rotation[:, 2]
        (x0, y0), (x1, y1) = poly.min(axis=0), poly.max(axis=0)
        boxes.append(TextBox(text, score, float(x0), float(y0), float(x1), float(y1)))
    return boxes
