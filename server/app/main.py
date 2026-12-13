"""BacaRuang API. Photos are processed in memory and never written to disk."""

from __future__ import annotations

import io
import os
import secrets
import threading
import time
from contextlib import asynccontextmanager
from dataclasses import asdict

import numpy as np
from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from PIL import Image, ImageOps

from .ocr import PaddleReader
from .pipeline import read_sign
from .rooms import load_rooms
from .yolo import YoloArrows

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_SIDE = 1600

# One OCR model serves all requests, and PaddleOCR is not thread-safe.
_lock = threading.Lock()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.rooms = load_rooms()
    if not hasattr(app.state, "reader"):  # tests inject their own
        app.state.reader = PaddleReader()
    weights = os.environ.get("BACARUANG_YOLO_WEIGHTS")
    app.state.fallback = YoloArrows(weights) if weights else None
    yield


app = FastAPI(title="BacaRuang", lifespan=lifespan)


def decode_image(data: bytes) -> np.ndarray:
    """Decode to BGR, upright according to EXIF, no larger than MAX_SIDE."""
    try:
        with Image.open(io.BytesIO(data)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (OSError, ValueError, Image.DecompressionBombError) as error:
        raise HTTPException(415, "not a readable image") from error
    image.thumbnail((MAX_SIDE, MAX_SIDE))
    return np.asarray(image)[:, :, ::-1].copy()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/read")
def read(
    request: Request,
    image: UploadFile = File(),
    destination: str = Form(),
    x_api_key: str | None = Header(default=None),
) -> dict:
    expected = os.environ.get("SIGN_API_KEY")
    if expected and not secrets.compare_digest((x_api_key or "").encode(), expected.encode()):
        raise HTTPException(401, "bad API key")

    state = request.app.state
    destination = destination.strip().upper()
    if destination not in state.rooms:
        raise HTTPException(422, "unknown room")

    data = image.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "image too large")
    pixels = decode_image(data)

    started = time.perf_counter()
    with _lock:
        reading = read_sign(pixels, destination, state.rooms, state.reader, state.fallback)
    return {**asdict(reading), "ms": round((time.perf_counter() - started) * 1000)}
