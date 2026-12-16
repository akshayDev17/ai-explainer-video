// Component: pixel grid (look prop "pixel grid"). Script-side; styled by components/kit.css (.cell) and the look's tokens.
//   PixelGrid.build(parent, { id, left, top, cols, rows, cell, level: (r, c) => 0..4, shade?: [px index per level], skip?: (r, c) => bool, numbers?: false })  -> the container element
//   numbers: false leaves the container WITHOUT data-grid. The attribute exempts printed numbers (coordinates, pixel values) from the page-chrome lint and the number check, and the lint refuses it
//            (X1) on a container that is small and prints nothing: a grid that prints no numbers must be built with numbers: false. Default (numbers absent or true): data-grid is set.
//   skip: cells for which it returns true are not built (a ring of cells around a hole: the padding border).
//   shade (optional) maps a level to the look's grey --px-N, e.g. [0, 2, 3]; the level itself stays the number the maths uses.
// A container <div id class="abs" data-grid> holding cols x rows cells (class "cell" from components/kit.css: border, fill var(--px-N)).
// data-grid (unless numbers: false): the layout/text checks and the page-chrome lint treat anything printed inside as picture, not a claim.
// Returns the container; the cell elements are its children, row-major, with data-r / data-c.
(function () {
  function build(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = 'abs'; if (o.numbers !== false) el.setAttribute('data-grid', '');
    el.style.cssText = `left:${o.left}px;top:${o.top}px;width:${o.cols * o.cell}px;height:${o.rows * o.cell}px`;
    for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) {
      if (o.skip && o.skip(r, c)) continue;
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
