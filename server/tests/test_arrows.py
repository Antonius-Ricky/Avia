import cv2
import numpy as np
import pytest

from app.arrows import DIRECTIONS, find_arrows

from .signs import NAVY, WHITE, arrow_polygon


def canvas(color):
    return np.full((500, 800, 3), color, np.uint8)


@pytest.mark.parametrize("direction", DIRECTIONS)
@pytest.mark.parametrize("fg,bg", [(WHITE, NAVY), (NAVY, WHITE)])
def test_reads_each_direction_in_both_polarities(direction, fg, bg):
    image = canvas(bg)
    cv2.fillPoly(image, [arrow_polygon(direction, 400, 250, 120)], fg, cv2.LINE_AA)
    assert [(a.direction, a.doubtful) for a in find_arrows(image)] == [(direction, False)]


def test_reads_a_thin_line_arrow():
    image = canvas(WHITE)
    cv2.line(image, (300, 250), (450, 250), NAVY, 20)
    cv2.line(image, (390, 190), (450, 250), NAVY, 20)
    cv2.line(image, (390, 310), (450, 250), NAVY, 20)
    assert [(a.direction, a.doubtful) for a in find_arrows(image)] == [("right", False)]


@pytest.mark.parametrize("text", ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ", "0123456789"])
def test_letters_and_digits_are_not_confident_arrows(text):
    image = canvas(WHITE)
    cv2.putText(image, text, (20, 260), cv2.FONT_HERSHEY_SIMPLEX, 2.4, NAVY, 7, cv2.LINE_AA)
    assert [a for a in find_arrows(image) if not a.doubtful] == []


def test_plain_shapes_are_not_arrows():
    image = canvas(WHITE)
    cv2.rectangle(image, (50, 50), (200, 200), NAVY, -1)
    cv2.circle(image, (400, 130), 80, NAVY, -1)
    cv2.fillPoly(image, [np.array([[550, 200], [650, 40], [750, 200]])], NAVY)
    assert find_arrows(image) == []
