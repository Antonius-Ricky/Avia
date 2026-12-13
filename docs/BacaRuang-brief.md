# Project Brief: BacaRuang, a Sign Direction Reader for Avia (Version 1)

Dec 14, 2026 · @Amory

## Objective

BacaRuang lets a visually impaired user choose a room, photograph a direction sign and hear which way it points, such as "K1B, to the right". It runs without an LLM.

**Assumption:** the building already has signs showing room codes with arrows.

## Scope

| In scope | Out of scope |
| --- | --- |
| Choosing a destination from a room list | LLM or VLM |
| Photographing a sign | Continuous live video |
| Reading room codes and arrows | Directions where there is no sign |
| Speaking the direction in Indonesian | Obstacle, stair and hazard detection |
| A feature inside the Avia web app | Help requests to security guards |

## User flow

1. Choose a destination, such as K1B.
2. Take a photo of the sign.
3. The app reads the room codes and arrows.
4. It finds the arrow that belongs to the destination.
5. It speaks the result, or asks for a new photo.

## Technical design

| Part | Choice |
| --- | --- |
| Front end and camera | Avia web app (Next.js, TypeScript) |
| Server | Python FastAPI, hosted separately |
| Room codes | PaddleOCR, checked against the room list |
| Arrows | OpenCV shape matching, with a small YOLO model as fallback |
| Pairing | Nearest arrow in the same row of the sign |
| Speech | Browser `speechSynthesis` |

## Behaviour rules

- Say what the sign shows. Never say the path is clear.
- Read an up arrow as "up arrow", not "go upstairs".
- If the room or arrow is doubtful, say "not sure".
- If the destination is not on the sign, say so and give no direction.
- Use large, labelled buttons that work with TalkBack and VoiceOver.

## Milestones

| Step | Done when |
| --- | --- |
| 1. Read room codes | Codes are read from test photos |
| 2. Read arrows and pair them | The destination gets the correct arrow |
| 3. Add speech | The result is spoken on a phone |
| 4. Integrate with Avia | The feature works in the Avia web app |
| 5. Evaluate | Accuracy and failure cases are documented |

## Evaluation

Test on about 100 sign photos, including tilted, blurred, distant and glare-affected ones. Measure room code accuracy, direction accuracy, wrong directions announced and response time.

Tests with visually impaired users come later and need ethics approval and a companion.

## Open items

- [ ] Choose the test building and collect its room list.
- [ ] Photograph its direction signs, with permission.
- [ ] Confirm permission to reuse the Avia code, since its repository page shows no license.
- [ ] Set the deadline.

**Next version:** QR codes at junctions, for places without signs.
