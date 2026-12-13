"""Optional YOLO arrow detector, used when shape matching is doubtful.

No trained weights ship with the project. Train a model on photos of the
building's signs with classes named like the keys of arrows.DIRECTIONS, install
`ultralytics`, and set BACARUANG_YOLO_WEIGHTS to the weights file.
"""

from __future__ import annotations

import numpy as np

from .arrows import DIRECTIONS, Arrow

MIN_CONFIDENCE = 0.6


class YoloArrows:
    def __init__(self, weights: str) -> None:
        from ultralytics import YOLO

        self._model = YOLO(weights)

    def __call__(self, image: np.ndarray) -> list[Arrow]:
        result = self._model.predict(image, conf=MIN_CONFIDENCE, verbose=False)[0]
        arrows = []
        for box in result.boxes:
            name = result.names[int(box.cls)]
            if name in DIRECTIONS:
                x0, y0, x1, y1 = (float(v) for v in box.xyxy[0])
                arrows.append(Arrow(name, float(box.conf), False, x0, y0, x1, y1))
        return arrows
