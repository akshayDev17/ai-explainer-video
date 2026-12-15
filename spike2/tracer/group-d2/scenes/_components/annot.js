// PROTOTYPE - throwaway (spike/tracer-1). Component: annotation arrow (a measuring arrow in --ink-soft, the look's "stride ghost" jump arrow).
// NEW (no arrow component in the absorbed copy).
//   Annot.arrow(parent, { id, x, y, len, dir: 'h' | 'v', heads: 1 | 2 })  -> the element
// A shaft 4 px thick plus one or two filled heads, made of divs (no svg, so the look-check sees only var() colours). (x, y) is the top-left of its
// bounding box; 'h' runs right, 'v' runs down; heads: 1 = at the far end, 2 = at both ends. No text, so the layout check ignores it.
(function () {
  const T = 5, H = 16, S = 11;   // shaft thickness, head length, head half-width
  function arrow(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = 'abs';
    const h = o.dir === 'h', long = o.len, thick = 2 * S;
    el.style.cssText = `left:${o.x}px;top:${o.y}px;width:${h ? long : thick}px;height:${h ? thick : long}px`;
    const part = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;' + css; el.appendChild(d); };
    const col = 'var(--ink-soft)';
    part(h ? `left:0;top:${S - T / 2}px;width:${long}px;height:${T}px;background:${col}` : `top:0;left:${S - T / 2}px;height:${long}px;width:${T}px;background:${col}`);
    const head = (atEnd) => h
      ? part(`${atEnd ? 'right' : 'left'}:0;top:0;width:0;height:0;border-top:${S}px solid transparent;border-bottom:${S}px solid transparent;${atEnd ? 'border-left' : 'border-right'}:${H}px solid ${col}`)
      : part(`${atEnd ? 'bottom' : 'top'}:0;left:0;width:0;height:0;border-left:${S}px solid transparent;border-right:${S}px solid transparent;${atEnd ? 'border-top' : 'border-bottom'}:${H}px solid ${col}`);
    head(true); if (o.heads === 2) head(false);
    parent.appendChild(el);
    return el;
  }
  window.Annot = { arrow };
})();
