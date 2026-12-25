# Explainer video

Skills that turn source material (coursework notes or a codebase) into narrated explainer videos, stage by stage.

## Language

**Motionmaxed skill**:
`motionmaxed-explainer-video-from-coursework`: the coursework skill's process joined with motionmaxxing's scene craft, owning both outright.
_Avoid_: hybrid, child, lite motionmaxxing

**Parent skill**:
A skill whose process or scene craft the motionmaxed skill absorbed: the coursework skill (process) and motionmaxxing (scene craft).
_Avoid_: base skill, upstream skill

**Stage**:
One named step of making a video, timed and attempted as a unit.
_Avoid_: step, phase

**Stage attempt**:
One run of a stage; re-running the same stage for the same video is the next attempt.
_Avoid_: retry, rerun

**Handoff note**:
The short note in a video's work directory, rewritten at the end of every stage, that tells whoever picks the run up next what is done, what is next and what is still open.
_Avoid_: status file, progress log

**Revision**:
One render-look-fix cycle on a single scene inside a stage, recorded with its reason.
_Avoid_: fix loop, iteration

**Host**:
The kind of page a segment's scene is drawn on (diagram, code, svg or html), chosen per segment.
_Avoid_: renderer, lane

**Source material**:
The text a course provides; the only input a coursework skill takes from the course.
_Avoid_: course assets, course config

**Look**:
The visual identity of one video series (palette, type, what the accent means, recurring props), decided by the skill, never supplied by the course.
_Avoid_: theme, brand, style

**Token source**:
The harness-specific place a stage's token use is read from; where none exists, token use is recorded as unavailable, never estimated.
_Avoid_: token estimate

**Coverage auditor**:
A fresh sub-agent, never the script agent, that checks a narration against its source in stage 20b and writes `AUDIT.md`: findings by source line, category and severity (D56). It also checks the packaging in 25a.
_Avoid_: reviewer, critic, student test (the skill has none, D5)

**Fix round**:
One numbered list of audit findings (`FIX-ROUND-<n>.md`) sent by the conductor to the same script agent, answered item by item FIXED or DISPUTED, then re-audited (D56). At most three per script.

**Density check**:
The seventh pre-render scene check (`density-check.mjs`, D55): measures text on screen (words per run, words visible at once, narration printed) so that pictures, not text, carry the explanation.

**Thought chain**:
A source written as a chain of reasoning (a question, the first attempt, why it breaks, the fix, the closing question that leads on), spoken link by link in the source's order (D57).

**Series decisions**:
Choices that hold for every video of one course (the accent's meaning, the theme), recorded once in that series' `look.md` (D59).
