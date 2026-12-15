# Gate-flag log (D1): every motionmaxxing gate flag seen on the fixtures, real fault or false alarm

PROTOTYPE - throwaway. Evidence files are under `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/d1/` (`gates/`, `lint-all/`, `checks/`). "Retuned" = the absorbed copy; "original" = the installed skill's script, read only to show what it said.

| Fixture | Gate flag | Script | Verdict | Reason |
|---|---|---|---|---|
| `lint-grid-pass` (grid with edge coordinates, equation, "3 / 4 of the cells") | C1 x11 (edge numbers of the grid) | original | **false alarm** | the numbers are the grid's own coordinates; they are the picture |
| same | C3 "3 / 4 of the cells are dark" | original | **false alarm** | prose in the middle of the frame, not a chapter counter |
| same | none | retuned | n/a (pass) | `data-grid`/`data-eq` exemption; C3 only in chrome zones; the note "36 text blocks exempt" is printed |
| `lint-grid-noattr` (same grid, attribute removed) | C1 x11 | retuned | **true flag, intended** | proves the pass above is the exemption's doing, not a blind spot |
| `lint-stray-corner` ("17" at the top right) | C1 | both | **real fault** | a stray number label in a corner |
| `lint-stray-in-grid` (stray label wearing `data-grid`) | C1 and X1 | retuned | **real fault** | the exemption is refused (container under 2% of the frame, one block) |
| `lint-stray-in-ui` (stray label wearing `data-ui`) | PASS | original | **false negative of the original** | any element marked data-ui is exempt, so a stray label can exempt itself |
| `lint-stray-in-ui` | C1 and X1 | retuned | **real fault** | same guard now applies to `data-ui` |
| `layout-offframe` (text running off the bottom right) | C1 | retuned lint | **real fault** | small text in the corner zone, partly off the frame (the layout check also fails it, OFFFRAME) |
| `look-scene`, `look-scene-bad`, `text-seg2-clean`, `text-seg2-wrong` | D1 WARN (left-anchored single-line headline) | retuned lint | **real (taste), not a fail** | a held left-aligned text stack is the deck look the taste rules forbid; kept as WARN. These are check fixtures, not scenes |
| all other fixtures | none | retuned lint | n/a | G5 PASS |
| `creep.mp4`, `drift.mp4` (zoom 0.9 % and 4.8 % over 6 s) | G6 FAIL (creep 0.0-6.0 s) | retuned look.py | **real fault** | picture changes a little every frame; frame skipping cannot reuse it |
| same | no flag (G0, G2, G3 PASS, "static-ish" 1.5 s) | original look.py | **false negative of the original** | it counts slow drift as held and has no creep notion |
| `hold.mp4` (4 held stills, longest 2.2 s) | none | retuned | n/a (pass) | 98 % of frames are true holds |
| `hold-ease.mp4` (2 s still, 0.5 s cross-fade, 3.5 s still) | G3 FAIL end hold 3.5 s > 2.4 s | retuned | **real fault** | the final hold is longer than the narration tail plus slack; G6 passes it (the fade is under 0.8 s) |
| first `hold.mp4` (3 s + 3 s) | G0 NO MOTION (1 of 179 frames moving) | retuned before the G0 retune | **false alarm** (fixed) | a hold-heavy picture moves on a few frames only; threshold 5 % -> 1 % |
| `look-scene-bad` | L3, L4 x4 | look-check | **real fault** | scene overrides `--accent`, has hex colours, a font-family and an rgb() |
| `seek-unsafe` | selftest mismatch | Motion.selfTest | **real fault** | text depends on Math.random |

Counts: 3 false alarms of the original on explainer content (C1, C3, G0-style NO MOTION), 2 false negatives of the original (data-ui self-exemption, creep), 0 false alarms of the retuned gates on the clean fixtures (`scene-clean`, `lint-clean`, `lint-grid-pass`, `hold.mp4`).
Not tested: the G2 flat-frame gate on a real scene render, the G0 expect-audio branch (no audio in these synthetic videos), and every G5 rule other than C1, C3, C4, D1, X1 (no fixture was written for C2, C5, C6, C7, P1, T1, V1-V5; they are unchanged from the original).
