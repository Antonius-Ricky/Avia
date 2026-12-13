"""End to end through the HTTP API with the real OCR model (downloaded on first run)."""

import io

import cv2
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

from .signs import NAVY, WHITE, draw_sign, tilt


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def post(client, data, **headers):
    return client.post("/read", files={"image": ("sign.jpg", data)}, headers=headers)


def jpeg(image):
    return cv2.imencode(".jpg", image)[1].tobytes()


def read(client, image):
    body = post(client, jpeg(image)).json()
    return {item["label"]: item["direction"] for item in body["items"]}


SIGN = [("left", "K1A"), ("right", "K1B"), ("up", "L1C")]
EXPECTED = {"K1A": "left", "K1B": "right", "L1C": "up"}


@pytest.mark.parametrize("colours", [(WHITE, NAVY), (NAVY, WHITE)])
def test_reads_every_line_with_its_direction(client, colours):
    assert read(client, draw_sign(SIGN, *colours)) == EXPECTED


@pytest.mark.parametrize("degrees", [-12, 12])
def test_tilted_sign(client, degrees):
    assert read(client, tilt(draw_sign(SIGN), degrees)) == EXPECTED


def test_blurred_sign_is_never_wrong(client):
    for size in (7, 15, 31, 51):
        found = read(client, cv2.GaussianBlur(draw_sign(SIGN), (size, size), 0))
        assert all(direction in (EXPECTED.get(label), None) for label, direction in found.items())


def test_reads_words_other_than_room_codes(client):
    assert read(client, draw_sign([("left", "TOILET"), ("right", "LIFT")])) == {"TOILET": "left", "LIFT": "right"}


def test_room_without_an_arrow(client):
    assert read(client, draw_sign([(None, "K1B")])) == {"K1B": None}


def test_blank_picture_reads_nothing(client):
    assert read(client, draw_sign([(None, "")])) == {}


def test_rejects_bad_input(client):
    assert post(client, b"not an image").status_code == 415


def test_api_key(client, monkeypatch):
    monkeypatch.setenv("SIGN_API_KEY", "secret")
    assert post(client, jpeg(draw_sign(SIGN))).status_code == 401
    assert post(client, jpeg(draw_sign(SIGN)), **{"X-Api-Key": "secret"}).status_code == 200


def test_exif_rotated_photo_is_read_upright(client):
    """Phones store portrait shots sideways with a rotation tag."""
    sideways = Image.fromarray(cv2.cvtColor(draw_sign(SIGN), cv2.COLOR_BGR2RGB)).transpose(Image.Transpose.ROTATE_90)
    exif = Image.Exif()
    exif[0x0112] = 6  # rotate 90 degrees clockwise to display
    buffer = io.BytesIO()
    sideways.save(buffer, "JPEG", exif=exif)
    assert {i["label"]: i["direction"] for i in post(client, buffer.getvalue()).json()["items"]} == EXPECTED
