// Builds look.css from look.json. The ONLY place that turns the look into CSS (look-gen.mjs writes it, look-check.mjs verifies it).
// look.json: { name, series, theme, format: { width, height, fps, unit_px }, tokens: { "--name": "#hex" ... "--font": "..." },
//              type: { scale_px: { label, body, statement, number }, weights: {..}, min_px }, roles, rules, props, derived_from }.
// What is generated: the token variables, the reset, the ground (with a graph-paper grid when the look has a --paper-line token and format.unit_px), the four
// type classes t-label t-body t-statement t-number, .accent, .var, .eq. The picture props of the kit (cell, kernel, ghost, slab, ch-*) are in components/kit.css.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
export const REQUIRED_TOKENS = ['--ground', '--ink', '--ink-soft', '--ink-faint', '--accent', '--accent-tint', '--accent-ink', '--font'];

export function loadLook(path) {
  const raw = readFileSync(path);
  const look = JSON.parse(raw.toString('utf8'));
  return { look, hash: sha256(raw) };
}

// Problems that make a look unusable (errors) or the kit partly unstyled (warnings).
export function checkLook(look, kitCss = '') {
  const errors = [], warnings = [];
  const t = look.tokens || {};
  for (const k of REQUIRED_TOKENS) if (!t[k]) errors.push(`tokens: ${k} is missing`);
  for (const [k, v] of Object.entries(t)) if (k !== '--font' && !/^#[0-9a-fA-F]{6}$/.test(v)) errors.push(`tokens: ${k} must be a #rrggbb colour, got "${v}"`);
  const sc = look.type && look.type.scale_px, w = look.type && look.type.weights;
  for (const k of ['label', 'body', 'statement', 'number']) { if (!sc || !(sc[k] > 0)) errors.push(`type.scale_px.${k} is missing`); if (!w || !(w[k] > 0)) errors.push(`type.weights.${k} is missing`); }
  const f = look.format;
  if (!f || !(f.width > 0) || !(f.height > 0)) errors.push('format.width / format.height are missing');
  if (sc && look.type.min_px && sc.label < look.type.min_px) errors.push(`type.scale_px.label (${sc.label}) is below type.min_px (${look.type.min_px})`);
  if (sc && sc.label < 28) errors.push(`type.scale_px.label (${sc.label}) is below 28 px, the floor for narration-bearing text at 1920 x 1080`);
  const used = new Set([...kitCss.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]));
  const missing = [...used].filter((k) => !(k in t));
  if (missing.length) warnings.push(`the kit stylesheet (components/kit.css) uses ${missing.join(', ')}, which this look does not define: kit props that use them will be unstyled`);
  return { errors, warnings };
}

export function buildCss(look, hash) {
  const t = look.tokens, ty = look.type, f = look.format, w = ty.weights, sc = ty.scale_px;
  const vars = Object.entries(t).map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const grid = '--paper-line' in t && f.unit_px;
  return `/* GENERATED from look.json (sha256 ${hash}). Do not edit; regenerate with: node tools/scene/look-gen.mjs */
/* tokens ${JSON.stringify(t)} */
:root {
${vars}
${f.unit_px ? `  --unit: ${f.unit_px}px;\n` : ''}}
* { box-sizing: border-box; }
html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; background: var(--ground); }
#main {
  position: absolute; left: 0; top: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden;
  background-color: var(--ground);
${grid ? `  background-image: linear-gradient(var(--paper-line) 1px, transparent 1px), linear-gradient(90deg, var(--paper-line) 1px, transparent 1px);
  background-size: var(--unit) var(--unit);
` : ''}  color: var(--ink); font-family: var(--font); font-weight: ${w.body}; font-variant-numeric: tabular-nums;
}
.t-label     { font-size: ${sc.label}px;     line-height: ${Math.round(sc.label * 1.3)}px;     font-weight: ${w.label};     color: var(--ink-soft); }
.t-body      { font-size: ${sc.body}px;      line-height: ${Math.round(sc.body * 1.3)}px;      font-weight: ${w.body};      color: var(--ink); }
.t-statement { font-size: ${sc.statement}px; line-height: ${Math.round(sc.statement * 1.22)}px; font-weight: ${w.statement}; color: var(--ink); }
.t-number    { font-size: ${sc.number}px;    line-height: ${Math.round(sc.number * 1.1)}px;    font-weight: ${w.number};    color: var(--ink); }
.accent { color: var(--accent); }
.var { font-style: italic; }
.eq  { font-size: 56px; line-height: 72px; color: var(--ink); }
`;
}
