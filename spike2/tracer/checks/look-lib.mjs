// PROTOTYPE - throwaway (spike/tracer-1). Builds look.css from look.json. The ONLY place that turns the look into CSS.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

export function loadLook(path) {
  const raw = readFileSync(path);
  const look = JSON.parse(raw.toString('utf8'));
  return { look, hash: sha256(raw) };
}

export function buildCss(look, hash) {
  const t = look.tokens, ty = look.type, f = look.format, w = ty.weights, sc = ty.scale_px;
  const vars = Object.entries(t).map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const tokenJson = JSON.stringify(t);
  return `/* GENERATED from look.json (sha256 ${hash}). Do not edit; regenerate with: node checks/make-look.mjs */
/* tokens ${tokenJson} */
:root {
${vars}
  --unit: ${f.unit_px}px;
}
* { box-sizing: border-box; }
html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; background: var(--ground); }
#main {
  position: absolute; left: 0; top: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden;
  background-color: var(--ground);
  background-image: linear-gradient(var(--paper-line) 1px, transparent 1px), linear-gradient(90deg, var(--paper-line) 1px, transparent 1px);
  background-size: var(--unit) var(--unit);
  color: var(--ink); font-family: var(--font); font-weight: ${w.body}; font-variant-numeric: tabular-nums;
}
.t-label     { font-size: ${sc.label}px;     line-height: ${Math.round(sc.label * 1.3)}px;     font-weight: ${w.label};     color: var(--ink-soft); }
.t-body      { font-size: ${sc.body}px;      line-height: ${Math.round(sc.body * 1.3)}px;      font-weight: ${w.body};      color: var(--ink); }
.t-statement { font-size: ${sc.statement}px; line-height: ${Math.round(sc.statement * 1.22)}px; font-weight: ${w.statement}; color: var(--ink); }
.t-number    { font-size: ${sc.number}px;    line-height: ${Math.round(sc.number * 1.1)}px;    font-weight: ${w.number};    color: var(--ink); }
.accent { color: var(--accent); }
.var { font-style: italic; }
.eq  { font-size: 56px; line-height: 72px; color: var(--ink); }
.cell   { position: absolute; border: 1px solid var(--paper-line); background: var(--px-0); color: var(--ink); text-align: center; }
.kernel { position: absolute; border: 4px solid var(--accent); background: color-mix(in srgb, var(--accent-tint) 55%, transparent); color: var(--accent-ink); }
.ghost  { position: absolute; border: 3px dashed var(--ink-faint); }
.slab   { position: absolute; background: var(--ground-2); border: 2px solid var(--ink-faint); }
.ch-r { background: color-mix(in srgb, var(--ch-r) 35%, var(--px-0)); }
.ch-g { background: color-mix(in srgb, var(--ch-g) 35%, var(--px-0)); }
.ch-b { background: color-mix(in srgb, var(--ch-b) 35%, var(--px-0)); }
`;
}
