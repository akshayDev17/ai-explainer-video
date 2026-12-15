<!-- Text for the "Render" section of skills/motionmaxed-explainer-video-from-coursework/SKILL.md. That draft lives on branch docs/decisions-render-contract, not on main, so it is kept here until that file lands; paste it in then and delete this file. -->

## Render

Scenes are free HTML pages in motionmaxxing's contract (`__seek(t)`, `__duration`, `__ready`). The shared render tools reach them through an HTML host adapter (D34), so a scene never learns the renderer's own contract. The tools live in the shared tools folder, `skills/explainer-video-from-coursework/tools/` (D42), and every option below is opt-in: the older skills run those tools without any of these options and get what they always got.

**Render a film in two commands.**

1. Pin the film's render config once, from the beats input the audio stage wrote: `node tools/film-config.mjs --work <workDir> --film <name> --out <workDir>/film-render-config.json [--mode gpu|software] [--renders-log <jsonl>]`. It reads the segment keys, windows and frame counts from `<workDir>/audio/beats-input.json` (nothing is typed in), records the one Chrome mode, binary and flag set of the whole film (D35), and writes the speed options with their defaults.
2. Render every segment in parallel, each on its own port: `bash tools/render-film.sh --work <workDir> --config <workDir>/film-render-config.json --out <outDir> [--renders-log <jsonl>] [--port0 9451]`. Each segment lands in `<outDir>/<key>/part-<key>.mp4` with a `part-<key>.render.json` sidecar. Then `node tools/assemble.mjs --parts-dir <outDir> --film-config <config> ...` checks the parts and joins them.

**Options and defaults** (see `OPTIMIZATIONS.md` for each one's measured effect, pixel effect and consent state):

| Option | Default |
|---|---|
| Chrome mode | `gpu`, pinned for the whole film (`--mode software` is the older skills' default) |
| Frame transport | PNG, lossless |
| Frame skipping on page state | off |
| Segments in parallel on separate ports | on |

**Guards, all on by default in this path.**
- **Stale frame:** a scene's seek may be asynchronous; the host awaits it before the screenshot. `node tools/settle-check.mjs --work <workDir> --scene <key>` proves it per scene: a frame is stale when the first screenshot after a seek differs from the settled one, and any stale frame fails the scene (exit 1).
- **Wrong video:** every render is started with `--scene-key`, and the page must report that scene (exit 4 otherwise). A port someone already holds is refused (exit 3), because a second browser on the same port silently encodes the first one's video. At assembly, each part's sidecar must name the segment it is filed under, its sha256 must match the file, and the film's pin must match every part (`tools/mode-pin-check.mjs`).

**Consent.** GPU is on by consent (D35). JPEG transport and frame skipping can change pixels, so they are off until the user consents (D39): ask, show the measured effect from `OPTIMIZATIONS.md`, record the answer in the film's render config, and never switch either on silently.
