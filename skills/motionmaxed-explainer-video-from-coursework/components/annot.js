// Component: annotation arrow (a measuring arrow in --ink-soft, the look's "stride ghost" jump arrow).
//   Annot.arrow(parent, { id, x, y, len, dir: 'right' | 'left' | 'down' | 'up' (also 'h' = right, 'v' = down), heads: 1 | 2 })  -> the element
// A shaft 5 px thick plus one or two filled heads, made of divs (no svg, so the look-check sees only var() colours). (x, y) is the top-left of its
// bounding box whatever the direction; the arrow points the way dir says; heads: 1 = at the far end (the tip), 2 = at both ends. No text, so the layout check ignores it.
(function () {
  const T = 5, H = 16, S = 11;   // shaft thickness, head length, head half-width
  function arrow(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = 'abs';
    const dir = o.dir === 'h' ? 'right' : o.dir === 'v' ? 'down' : o.dir;
    if (!['right', 'left', 'down', 'up'].includes(dir)) throw new Error('Annot.arrow: dir must be right, left, down or up (or h, v), got ' + JSON.stringify(o.dir));
    const h = dir === 'right' || dir === 'left', flip = dir === 'left' || dir === 'up', long = o.len, thick = 2 * S;
    el.style.cssText = `left:${o.x}px;top:${o.y}px;width:${h ? long : thick}px;height:${h ? thick : long}px`;
    const part = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;' + css; el.appendChild(d); };
    const col = 'var(--ink-soft)';
    part(h ? `left:0;top:${S - T / 2}px;width:${long}px;height:${T}px;background:${col}` : `top:0;left:${S - T / 2}px;height:${long}px;width:${T}px;background:${col}`);
    const head = (atTip) => { const end = atTip !== flip;           // end = the right (or bottom) side of the box
      return h
        ? part(`${end ? 'right' : 'left'}:0;top:0;width:0;height:0;border-top:${S}px solid transparent;border-bottom:${S}px solid transparent;${end ? 'border-left' : 'border-right'}:${H}px solid ${col}`)
        : part(`${end ? 'bottom' : 'top'}:0;left:0;width:0;height:0;border-left:${S}px solid transparent;border-right:${S}px solid transparent;${end ? 'border-top' : 'border-bottom'}:${H}px solid ${col}`); };
    head(true); if (o.heads === 2) head(false);
    parent.appendChild(el);
    return el;
  }
  window.Annot = { arrow };
})();
