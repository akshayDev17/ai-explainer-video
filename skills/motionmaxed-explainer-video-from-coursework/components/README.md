# components: the scene kit

Copied into every run as `<work>/_kit/components/`. A scene links only what it uses.

| File | What | Global |
|---|---|---|
| `scene.template.html` | the starting scene (made by `tools/scene/new-scene.mjs <key>`) | |
| `kit.css` | the picture props, styled from the series look's tokens only: `.cell .kernel .ghost .slab .ch-r .ch-g .ch-b` | |
| `pixel-grid.js` | a grid of cells, each a `.cell` with its grey level | `PixelGrid.build(parent, opts)` |
| `kernel.js` | a kernel window with printed weights, its hop path and the sum it computes | `Kernel.build / hops / sum / fmt` |
| `annot.js` | a measuring arrow (shaft and one or two heads) in `--ink-soft` | `Annot.arrow(parent, opts)` |
| `chip.js` | a paper plate for a label that sits over something busy (`z-index` above script-built things) | `Chip.build(parent, opts)` |

The API of each is in the header of its file. The kit grows only from components that repeat across scenes. A scene that needs a variant copies the component into its own folder; it does not edit the shared file. The scripts set `data-grid` / `data-box` on what they build, so the layout and text checks treat a printed grid as picture and a window as a box.
