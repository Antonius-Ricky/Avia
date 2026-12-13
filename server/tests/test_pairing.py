import pytest

from app.arrows import Arrow
from app.pairing import decide
from app.rooms import TextBox, load_rooms, match_room

ROOMS = load_rooms()


def text(value, x, y, score=0.99):
    return TextBox(value, score, x, y, x + 30 * len(value), y + 50)


def arrow(direction, x, y, doubtful=False):
    return Arrow(direction, 0.9, doubtful, x, y, x + 60, y + 50)


def test_room_list_comes_from_the_web_app_zones():
    assert {"K1B", "L1C", "M3CD", "LDA"} <= ROOMS


@pytest.mark.parametrize("read,room", [("K1B", "K1B"), ("KIB", "K1B"), ("K18", "K1B"), ("XYZ", None)])
def test_look_alike_characters(read, room):
    assert match_room(read, ROOMS) == room


def test_picks_the_arrow_in_the_destination_row():
    boxes = [text("K1A", 200, 0), text("K1B", 200, 150)]
    arrows = [arrow("left", 80, 0), arrow("right", 80, 150)]
    reading = decide("K1B", boxes, arrows, ROOMS)
    assert (reading.status, reading.direction) == ("found", "right")


def test_one_arrow_serves_every_code_in_its_row():
    boxes = [text("K1A K1B K1C", 200, 0)]
    assert decide("K1B", boxes, [arrow("up", 80, 0)], ROOMS).direction == "up"


def test_picks_the_nearer_of_two_arrows_on_opposite_sides():
    boxes = [text("K1B", 100, 0), text("K2A", 600, 0)]
    arrows = [arrow("left", 20, 0), arrow("right", 720, 0)]
    assert decide("K1B", boxes, arrows, ROOMS).direction == "left"


@pytest.mark.parametrize(
    "arrows,reason",
    [
        ([], "no_arrow"),
        ([arrow("right", 80, 300)], "no_arrow"),
        ([arrow("right", 80, 0, doubtful=True)], "doubtful_arrow"),
        ([arrow("left", 130, 0), arrow("right", 300, 0)], "two_arrows"),
    ],
)
def test_doubtful_pairing_gives_no_direction(arrows, reason):
    reading = decide("K1B", [text("K1B", 200, 0)], arrows, ROOMS)
    assert (reading.status, reading.direction, reading.reason) == ("unsure", None, reason)


def test_low_confidence_text_is_unsure():
    reading = decide("K1B", [text("K1B", 200, 0, score=0.5)], [arrow("left", 80, 0)], ROOMS)
    assert (reading.status, reading.direction) == ("unsure", None)


def test_near_miss_is_unsure_rather_than_absent():
    reading = decide("K1B", [text("K1?B", 200, 0), text("K1X", 200, 150)], [], ROOMS)
    assert reading.status == "unsure"


def test_other_rooms_only_is_not_found():
    reading = decide("K1B", [text("L1C", 200, 0)], [arrow("right", 80, 0)], ROOMS)
    assert (reading.status, reading.direction, reading.rooms_seen) == ("not_found", None, ["L1C"])


def test_no_room_codes_is_unreadable():
    assert decide("K1B", [text("TOILET", 200, 0)], [], ROOMS).status == "unreadable"


def test_same_room_listed_twice_with_different_arrows_is_unsure():
    boxes = [text("K1B", 200, 0), text("K1B", 200, 200)]
    arrows = [arrow("left", 80, 0), arrow("right", 80, 200)]
    assert decide("K1B", boxes, arrows, ROOMS).reason == "conflict"
