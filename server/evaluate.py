"""Measure accuracy on labelled sign photos.

    python evaluate.py eval-photos

The folder holds the photos and labels.csv with the columns
file,destination,direction. Leave direction empty when the destination is not on
the sign, so that any announced direction counts as wrong.
"""

from __future__ import annotations

import csv
import statistics
import sys
import time
from pathlib import Path

from app.main import decode_image
from app.ocr import PaddleReader
from app.pipeline import read_sign
from app.rooms import load_rooms


def main(folder: Path) -> None:
    rooms, reader = load_rooms(), PaddleReader()
    with open(folder / "labels.csv", newline="", encoding="utf-8-sig") as handle:
        labels = list(csv.DictReader(handle))
    if not labels:
        sys.exit("labels.csv has no rows")

    code_read = code_total = correct = with_arrow = wrong = 0
    times, failures = [], []
    for row in labels:
        room, expected = row["destination"].strip().upper(), row["direction"].strip().lower() or None
        image = decode_image((folder / row["file"]).read_bytes())
        started = time.perf_counter()
        reading = read_sign(image, room, rooms, reader)
        times.append(time.perf_counter() - started)

        if expected:
            code_total += 1
            code_read += room in reading.rooms_seen
            with_arrow += 1
            correct += reading.direction == expected
        announced_wrong = reading.direction is not None and reading.direction != expected
        wrong += announced_wrong
        if announced_wrong or (expected and reading.direction != expected):
            failures.append(
                f"  {row['file']}: {room} expected {expected}, got {reading.status}"
                f" {reading.direction or reading.reason or ''}"
            )

    def rate(part: int, whole: int) -> str:
        return f"{part}/{whole} ({part / whole:.0%})" if whole else "n/a"

    print(f"Photos:                     {len(labels)}")
    print(f"Room code read:             {rate(code_read, code_total)}")
    print(f"Correct direction:          {rate(correct, with_arrow)}")
    print(f"Wrong directions announced: {rate(wrong, len(labels))}")
    print(f"Response time, median/max:  {statistics.median(times):.2f}s / {max(times):.2f}s")
    if failures:
        print("Failures:", *failures, sep="\n")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
