"""The YOLO fallback hook, with stand-ins for the OCR model and the detector."""

import numpy as np
import pytest

from app.arrows import Arrow
from app.pipeline import read_sign


class FixedText:
    def read(self, image):
        return [("K1B", 0.99, np.array([[200, 100], [290, 100], [290, 150], [200, 150]], float))]


BLANK = np.full((300, 500, 3), 255, np.uint8)


@pytest.mark.parametrize(
    "found,expected",
    [([Arrow("left", 0.9, False, 80, 100, 140, 150)], ("found", "left")), ([], ("unsure", None))],
)
def test_fallback_is_used_when_no_arrow_is_matched(found, expected):
    reading = read_sign(BLANK, "K1B", frozenset({"K1B"}), FixedText(), lambda image: found)
    assert (reading.status, reading.direction) == expected
