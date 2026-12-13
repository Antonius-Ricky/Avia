import pytest

from app.arrows import Arrow
from app.pairing import MAX_ITEMS, Item, read_lines
from app.rooms import TextBox, load_rooms, match_room

ROOMS = load_rooms()


def text(value, x, y, score=0.99):
    return TextBox(value, score, x, y, x + 30 * len(value), y + 50)


def arrow(direction, x, y, doubtful=False):
    return Arrow(direction, 0.9, doubtful, x, y, x + 60, y + 50)


def directions(boxes, arrows):
    return [(i.label, i.direction, i.unsure) for i in read_lines(boxes, arrows, ROOMS)]


def test_room_list_comes_from_the_web_app_zones():
    assert {"K1B", "L1C", "M3CD", "LDA"} <= ROOMS


@pytest.mark.parametrize("read,room", [("K1B", "K1B"), ("KIB", "K1B"), ("K18", "K1B"), ("XYZ", None)])
def test_look_alike_characters(read, room):
    assert match_room(read, ROOMS) == room


def test_each_row_takes_its_own_arrow_and_is_read_top_to_bottom():
    boxes = [text("K1B", 200, 150), text("K1A", 200, 0)]
    arrows = [arrow("left", 80, 0), arrow("right", 80, 150)]
    assert directions(boxes, arrows) == [("K1A", "left", False), ("K1B", "right", False)]


def test_one_arrow_serves_every_code_in_its_row():
    assert directions([text("K1A K1B", 200, 0)], [arrow("up", 80, 0)]) == [
        ("K1A", "up", False),
        ("K1B", "up", False),
    ]


def test_picks_the_nearer_of_two_arrows_on_opposite_sides():
    boxes = [text("K1B", 100, 0), text("K2A", 600, 0)]
    arrows = [arrow("left", 20, 0), arrow("right", 720, 0)]
    assert directions(boxes, arrows) == [("K1B", "left", False), ("K2A", "right", False)]


def test_a_room_with_no_arrow_is_read_without_a_direction():
    assert directions([text("K1B", 200, 0)], [arrow("right", 80, 300)]) == [("K1B", None, False)]


@pytest.mark.parametrize(
    "arrows",
    [[arrow("right", 80, 0, doubtful=True)], [arrow("left", 130, 0), arrow("right", 300, 0)]],
)
def test_a_doubtful_arrow_gives_no_direction(arrows):
    assert directions([text("K1B", 200, 0)], arrows) == [("K1B", None, True)]


def test_a_doubtful_code_is_left_out():
    assert read_lines([text("K1B", 200, 0, score=0.5)], [arrow("left", 80, 0)], ROOMS) == []


def test_other_words_are_read_with_their_arrows():
    assert read_lines([text("TOILET ->", 200, 0)], [arrow("left", 80, 0)], ROOMS) == [
        Item("TOILET", "text", "left")
    ]


@pytest.mark.parametrize("value,score", [("TOILET", 0.8), ("--", 0.99), ("12", 0.99)])
def test_noise_is_not_read(value, score):
    assert read_lines([text(value, 200, 0, score)], [], ROOMS) == []


def test_same_room_listed_twice_with_different_arrows_is_unsure():
    boxes = [text("K1B", 200, 0), text("K1B", 200, 200)]
    arrows = [arrow("left", 80, 0), arrow("right", 80, 200)]
    assert directions(boxes, arrows) == [("K1B", None, True)]


def test_a_long_text_is_cut_short():
    boxes = [text(f"ROOM {n}", 200, n * 100) for n in range(20)]
    assert len(read_lines(boxes, [], ROOMS)) == MAX_ITEMS
