// Component: kernel window (look prop "kernel window") with printed weights, its hop path, and the sum it computes. Styled by components/kit.css (.kernel).
//
//   Kernel.build(parent, { id, left, top, n, cell, weights, lines? })   -> { el, wl, rows }
//       lines: true rules the window into its n x n cells (a kernel whose size matters but whose numbers are not shown)
//       el   = the accent window (class kernel, data-box), n*cell px square, exactly n cells of the pixel grid underneath
//       wl   = the weights layer (data-grid when weights are printed; none when weights is null: an empty layer must not wear the exemption), rows = its n row elements (#<id>-r0..), each row holds n .w cells printed with weights[i][j]
//       weights may be null: the window is empty (a kernel before its numbers are shown).
//   Kernel.hops(M, sel, steps)  -> sets M.kf tracks for x and y.   steps: [{ f, x, y, frames?, ease?, cut? }] sorted by f; the start pose is { x: 0, y: 0 } at frame 0
//       a hop is a move that lands on (x, y) at frame f + frames (default 8, softLand) and then HOLDS; cut: true is a hard step on frame f (no travel).
//   Kernel.sum(level, weights, r0, c0, n)  -> sum over i,j of weights[i][j] * level(r0 + i, c0 + j)   (the number the kernel produces at that position)
//   Kernel.fmt(v)  -> a signed integer with the true minus sign (U+2212)
(function () {
  const fmt = (v) => (v < 0 ? '−' + (-v) : String(v));
  function build(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = 'kernel'; el.setAttribute('data-box', 'kernel');
    el.style.cssText = `left:${o.left}px;top:${o.top}px;width:${o.n * o.cell}px;height:${o.n * o.cell}px`;
    if (o.lines) { const g = 'color-mix(in srgb, var(--accent) 35%, transparent)'; el.style.backgroundImage = `linear-gradient(${g} 2px, transparent 2px),linear-gradient(90deg, ${g} 2px, transparent 2px)`; el.style.backgroundSize = `${o.cell}px ${o.cell}px`; el.style.backgroundOrigin = 'border-box'; }
    const wl = document.createElement('div');
    wl.id = o.id + '-w'; wl.className = 'abs'; if (o.weights) wl.setAttribute('data-grid', '');
    wl.style.cssText = `left:-4px;top:-4px;width:${o.n * o.cell}px;height:${o.n * o.cell}px`;   // the border is 4 px: cells line up with the pixel cells under the window
    const rows = [];
    for (let i = 0; i < o.n; i++) {
      const row = document.createElement('div');
      row.id = `${o.id}-r${i}`; row.className = 'abs';
      row.style.cssText = `left:0;top:${i * o.cell}px;width:${o.n * o.cell}px;height:${o.cell}px`;
      if (o.weights) for (let j = 0; j < o.n; j++) {
        const w = document.createElement('div');
        w.className = 'w'; w.textContent = fmt(o.weights[i][j]);
        w.style.cssText = `left:${j * o.cell}px;width:${o.cell}px;height:${o.cell}px`;
        row.appendChild(w);
      }
      wl.appendChild(row); rows.push(row);
    }
    el.appendChild(wl); parent.appendChild(el);
    return { el, wl, rows };
  }
  function hops(M, sel, steps) {
    const kx = [[0, 0]], ky = [[0, 0]];
    let px = 0, py = 0;
    for (const s of steps) {
      const fr = s.frames == null ? 8 : s.frames;
      if (s.cut) { kx.push([s.f, px], [s.f, s.x]); ky.push([s.f, py], [s.f, s.y]); }
      else { kx.push([s.f, px], [s.f + fr, s.x, s.ease || 'softLand']); ky.push([s.f, py], [s.f + fr, s.y, s.ease || 'softLand']); }
      px = s.x; py = s.y;
    }
    M.kf(sel, 'x', kx); M.kf(sel, 'y', ky);
  }
  function sum(level, weights, r0, c0, n) {
    let s = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += weights[i][j] * level(r0 + i, c0 + j);
    return s;
  }
  window.Kernel = { build, hops, sum, fmt };
})();
