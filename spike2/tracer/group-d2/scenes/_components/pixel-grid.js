// PROTOTYPE - throwaway (spike/tracer-1). Component: pixel grid (look prop "pixel grid").
// NEW (the absorbed motionmaxed copy has no grid-of-cells component; it is a film runtime, not an explainer kit).
//   PixelGrid.build(parent, { id, left, top, cols, rows, cell, level: (r, c) => 0..4, shade?: [px index per level] })  -> the container element
//   shade (optional) maps a level to the look's grey --px-N, e.g. [0, 2, 3]; the level itself stays the number the maths uses.
// A container <div id class="abs" data-grid> holding cols x rows cells (class "cell" from the look: border, fill var(--px-N)).
// data-grid: the layout/text checks and the page-chrome lint treat anything printed inside as picture, not a claim.
// Returns the container; the cell elements are its children, row-major, with data-r / data-c.
(function () {
  function build(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = 'abs'; el.setAttribute('data-grid', '');
    el.style.cssText = `left:${o.left}px;top:${o.top}px;width:${o.cols * o.cell}px;height:${o.rows * o.cell}px`;
    for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) {
      const d = document.createElement('div');
      d.className = 'cell'; d.dataset.r = r; d.dataset.c = c;
      d.style.cssText = `left:${c * o.cell}px;top:${r * o.cell}px;width:${o.cell}px;height:${o.cell}px;background:var(--px-${o.shade ? o.shade[o.level(r, c)] : o.level(r, c)})`;
      el.appendChild(d);
    }
    parent.appendChild(el);
    return el;
  }
  window.PixelGrid = { build };
})();
