# The look: one per series, derived from the text

A series (a coursework) has one look. Every scene of every video in it uses that look, so a viewer who sees two videos sees one channel. The course supplies only text; the look is derived from that text once, recorded, and reused. It lives in `<work>/look/` (`look.json` is the source, `look.css` is generated, `look.md` is the why) and is copied to `<work>/_kit/look/` for the scenes to link.

## When to derive and when to reuse
- The first video of a series: derive the look (below) before any scene is written, from the theme the user picked in the opening question round. The first sample frame (segment 1's contact sheet) is shown to the user in the final answer; do not stop the run to ask about it (SKILL.md section 1: every question is asked before the run).
- Every later video of the series: reuse the series look unchanged. Do not derive a new one; do not tweak a token for one video. If a later module genuinely needs something the look lacks, add a prop (below), and log it. A change to a token goes through `look.json` and `look-gen`, and every scene is re-checked (`look-check` fails a scene whose `look.css` is stale, which is how an edit mid-run is caught).
- A different series (another course) gets its own look.

## How to derive it from the source text
Read the series' text (the first module whole, the headings of the rest), the script's narrated segments, and ask, in this order. Write the answer and **the line of text that drove it** into `derived_from`: a look nobody can trace to the text is decoration.

1. **What is the subject made of?** The things the narration keeps drawing: grids of numbers, a timeline, a graph, a network of boxes, text and code. That is the ground the scenes sit on (a paper ground with a graph-paper grid for grids of numbers; a plain ground for a timeline). One ground for every scene: never a flat swatch change between scenes.
2. **What is the running example, and what colours does it have?** If the data has no hue (single-channel images), the data is grey (`--px-0` to `--px-4`) and hue is free to carry meaning. If the text names colours (the red, green and blue maps of a colour image), those hues belong to content and are taken: the accent must sit clear of them.
3. **What is the protagonist?** The one thing the series is about acting on the data (the kernel; the gradient; the request). It gets the one accent colour. See the accent rule.
4. **What objects recur in the narration?** Each becomes a prop (a name, a class, what it looks like, and the sentence that defines it). A prop is added when the text defines the object; a component is extracted only when it repeats in scenes.
5. **How are numbers and symbols written?** Digits as the trace table writes them; dimensions with the multiplication sign and spaces (`11 × 11`); tabular figures if the text is arithmetic-heavy; variables from the maths italic. Say whether formulas are revealed term by term.
6. **Type.** One neutral sans for prose and symbols (the runtime carries Inter, OFL), four sizes: label 28, body 40, statement 64, number 88 px at 1920 x 1080. 28 px is the floor for narration-bearing text; the layout check enforces it.
7. **Theme.** Light or dark, once, for the series (the user's choice, asked in the first run).

Check the contrast before settling (look-check does it): ink on ground at least 7, ink-soft and accent on ground at least 4.5, accent-ink on accent-tint at least 4.5, and no text token within 10 of a Tailwind zinc grey (the lint's V4 rule).

## What `look.json` holds
```
{ "name": "...", "series": "... (derived from <what text>)", "theme": "light",
  "format": { "width": 1920, "height": 1080, "fps": 30, "unit_px": 40 },            // unit_px: one grid cell of the ground; pixel cells in scenes are multiples of it
  "tokens": { "--ground": "#...", "--ground-2": "#...", "--paper-line": "#...",     // ground, a second sheet laid on it, the grid lines
              "--ink": "#...", "--ink-soft": "#...", "--ink-faint": "#...",          // text, secondary text, non-text strokes
              "--px-0": "#...", ... "--px-4": "#...",                                // data greys, light to dark
              "--accent": "#...", "--accent-tint": "#...", "--accent-ink": "#...",   // the one accent, its fill, text on its fill
              "--ch-r": "#...", "--ch-g": "#...", "--ch-b": "#...",                  // content hues, only when the text names colours
              "--font": "\"Inter\", system-ui, sans-serif" },
  "roles": { "--accent": "what it means, in one sentence", ... },                    // every token's job
  "type": { "scale_px": { "label": 28, "body": 40, "statement": 64, "number": 88 }, "weights": { ... }, "min_px": 28, "numerals": "...", "variables": "..." },
  "rules": { "numbers": [...], "formulas": [...], "accent": [...], "ground": "..." },
  "props": [ { "name": "...", "class": "...", "what": "...", "from": "the sentence that defines it" } ],
  "background": { ... }, "derived_from": [ { "choice": "...", "text_evidence": "...", "source": ["file:lines"] } ] }
```
Required tokens (look-gen refuses a look without them): `--ground --ink --ink-soft --ink-faint --accent --accent-tint --accent-ink --font`; every colour is `#rrggbb`. The kit's props (`components/kit.css`: cell, kernel, ghost, slab, channel sheets) use `--paper-line --px-0 --ground-2 --ch-r --ch-g --ch-b` as well; look-gen warns when a look lacks a token the kit uses.

`look-gen` writes `look.css`: the token variables, the reset, the ground (with a graph-paper grid when the look has `--paper-line` and `unit_px`), the type classes `t-label t-body t-statement t-number`, `.accent`, `.var` (italic variable) and `.eq`. Its first line records the sha256 of `look.json`; `look-check` rebuilds the css from the current `look.json` and fails a scene whose linked file differs (STALE, with the changed tokens), a scene that redefines a token on the page, and a scene with a colour literal or a `font-family`.

## The accent rule
**One accent colour, one meaning.** The meaning is the protagonist of the series (in a course on convolutional networks: the kernel, its window, its learned weights, and any count of those weights). If the thing being lit is not that, it is not accent-coloured: use ink weight, size or position. At most one accent-lit object per frame, except when two protagonists are compared (then both, and nothing else). The accent never carries two meanings in one series; widening its meaning for a later module is a decision to log and to take with the user, not an edit made inside a scene.

The accent must clear the content hues (a text that names red, green and blue maps forbids a red, green or blue accent), meet 4.5:1 on the ground for text, and be a hue nobody mistakes for an error or success colour.

## Series decisions (D59)
Decisions that hold for every video of ONE course are recorded in that series' `look.md`, under a heading "Series decisions", with the user's words and the date: what the accent means, what is emphasised without colour, the theme, and any rule the user set for the whole course. The skill itself stays course-neutral: it never hard-codes one course's choices. A run reads the series decisions, never asks them again within the series, and never edits them; a change is the user's, made for the whole series. (Example, the CNN coursework: "the accent means the kernel and nothing else", D50.)

Grounds: derive the ground from what the course's subject is made of, as a surface with light and texture (paper, a desk, a material), not a pattern laid over a flat colour. A background grid is right only when the course's data is itself a grid (pixels, a matrix); for other subjects a grid pattern is decoration (motionmaxxing lists it as a slop tell), and the grid belongs inside the objects that are grids (a byte row, a table), not behind everything.

## `look.md` (the why, written beside look.json)
A short table: each choice, its value, and what in the text drove it; the numbers and formulas rules; what the look refuses (no dark mode in this series, no gradients, vignette, glow or grain, no second accent, no per-scene ground change); and the honest limits (derived from the text read so far; props for later material not designed; where the accent's meaning may need widening). Keep a sample frame (`look-sample.png`) the user approved.

## Props, components, and when the kit grows
A prop is in the look because the text defines it. A **component** (a script that builds it) is in `components/` only when it repeated in more than one scene: the first scene builds it inline, the second reuses or extracts it. Do not build a component speculatively. A scene that needs a variant copies the component into its own folder and says so in its component log; it does not edit the shared file.
