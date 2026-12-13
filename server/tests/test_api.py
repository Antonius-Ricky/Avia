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


def read(client, image, destination, **headers):
    data = cv2.imencode(".jpg", image)[1].tobytes()
    return client.post(
        "/read", files={"image": ("sign.jpg", data)}, data={"destination": destination}, headers=headers
    )


SIGN = [("left", "K1A"), ("right", "K1B"), ("up", "L1C")]


@pytest.mark.parametrize("destination,direction", [("K1A", "left"), ("K1B", "right"), ("L1C", "up")])
@pytest.mark.parametrize("colours", [(WHITE, NAVY), (NAVY, WHITE)])
def test_reads_the_direction(client, destination, direction, colours):
    body = read(client, draw_sign(SIGN, *colours), destination).json()
    assert (body["status"], body["direction"]) == ("found", direction)


@pytest.mark.parametrize("degrees", [-12, 12])
def test_tilted_sign(client, degrees):
    body = read(client, tilt(draw_sign(SIGN), degrees), "K1B").json()
    assert (body["status"], body["direction"]) == ("found", "right")


def test_blurred_sign_is_never_wrong(client):
    for size in (7, 15, 31, 51):
        body = read(client, cv2.GaussianBlur(draw_sign(SIGN), (size, size), 0), "K1B").json()
        assert body["direction"] in ("right", None)


def test_destination_not_on_the_sign(client):
    body = read(client, draw_sign(SIGN), "K1C").json()
    assert (body["status"], body["direction"]) == ("not_found", None)


def test_room_without_an_arrow(client):
    body = read(client, draw_sign([(None, "K1B")]), "K1B").json()
    assert (body["status"], body["direction"]) == ("unsure", None)


def test_rejects_bad_input(client):
    assert read(client, draw_sign(SIGN), "ZZZ").status_code == 422
    response = client.post("/read", files={"image": ("x.jpg", b"not an image")}, data={"destination": "K1B"})
    assert response.status_code == 415


def test_api_key(client, monkeypatch):
    monkeypatch.setenv("SIGN_API_KEY", "secret")
    assert read(client, draw_sign(SIGN), "K1B").status_code == 401
    assert read(client, draw_sign(SIGN), "K1B", **{"X-Api-Key": "secret"}).status_code == 200


def test_exif_rotated_photo_is_read_upright(client):
    """Phones store portrait shots sideways with a rotation tag."""
    sideways = Image.fromarray(cv2.cvtColor(draw_sign(SIGN), cv2.COLOR_BGR2RGB)).transpose(Image.Transpose.ROTATE_90)
    exif = Image.Exif()
    exif[0x0112] = 6  # rotate 90 degrees clockwise to display
    buffer = io.BytesIO()
    sideways.save(buffer, "JPEG", exif=exif)
    body = client.post(
        "/read", files={"image": ("sign.jpg", buffer.getvalue())}, data={"destination": "K1B"}
    ).json()
    assert (body["status"], body["direction"]) == ("found", "right")
