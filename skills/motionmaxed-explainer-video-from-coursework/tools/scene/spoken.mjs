// Turns narration (numbers said in words) into the digits a screen would show.
//   spokenNumbers("a stride of four, eleven by eleven pixels") -> { nums: Set{'4','11'}, dims: Set{'11 × 11'} }
// Handles: zero..nineteen, twenty..ninety (with or without a hyphen), hundred, thousand, million, "and" inside a number, "point" decimals,
// ordinals first..twelfth and twentieth, digits already written, "percent", "a hundred" / "a thousand" (an article before a scale word is one),
// and hundreds with tens and ones: "one hundred ten" = 110, "a hundred and ten" = 110, "two hundred forty-one" = 241, "three thousand two hundred five" = 3205. Does NOT handle: fractions ("two thirds", "eighteen twenty-fifths"),
// "twice", "double", "a dozen", "half", Roman numerals, years said as pairs ("twenty fourteen"), or "x squared".
const U = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const T = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const O = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, twentieth: 20 };
const SCALE = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const isNumWord = (w) => w in U || w in T || w in SCALE || w in O;
const startsNumber = (tok, i) => isNumWord(tok[i]) || (tok[i] === 'a' && tok[i + 1] in SCALE);      // 'a hundred', 'a thousand'

export function tokenize(text) {
  // A comma, full stop, semicolon, colon, question or exclamation mark after a word is a BOUNDARY token ('|'), so "of four. Eleven by eleven" is 4 and
  // 11 x 11 (it used to read as 15) and "one, two, three" is three numbers (it used to read as 6).
  return text.toLowerCase().replace(/[’']s\b/g, '').replace(/[-‐-―]/g, ' ').replace(/[;:!?]/g, ',').replace(/[^a-z0-9.%,\s]/g, ' ').replace(/(\d),(\d{3})/g, '$1$2').replace(/([a-z0-9%])[.,]\s/g, '$1 | ').split(/\s+/).map((t) => t.replace(/^[.,]+|[.,]+$/g, '')).filter(Boolean);
}

// parse a run of number words starting at index i; returns { value, next } or null
function parseRun(tok, i) {
  let total = 0, cur = 0, used = 0, j = i, any = false;
  if (tok[i] === 'a' && tok[i + 1] in SCALE) { cur = 1; any = true; j++; used++; }                  // the article is the one of 'one hundred'
  while (j < tok.length) {
    const w = tok[j];
    if (w in U) { cur += U[w]; any = true; j++; used++; }
    else if (w in T) { cur += T[w]; any = true; j++; used++; }
    else if (w in O) { cur += O[w]; any = true; j++; used++; break; }
    else if (w === 'hundred' && any && cur < 100) { cur = (cur || 1) * 100; j++; used++; }            // a second 'hundred' after a finished hundreds group starts a new number
    else if ((w === 'thousand' || w === 'million' || w === 'billion') && any) { total += (cur || 1) * SCALE[w]; cur = 0; j++; used++; }
    else if (w === 'and' && any && j + 1 < tok.length && isNumWord(tok[j + 1]) && !(tok[j + 1] in O)) { j++; }
    else break;
  }
  if (!any) return null;
  return { value: total + cur, next: j };
}

export function spokenNumbers(text) {
  const tok = tokenize(text); const nums = new Set(); const dims = new Set(); const seq = [];
  for (let i = 0; i < tok.length;) {
    const w = tok[i];
    if (/^\d+(\.\d+)?%?$/.test(w)) { seq.push({ v: w.replace('%', ''), at: i }); nums.add(w.replace('%', '')); i++; continue; }
    const r = startsNumber(tok, i) ? parseRun(tok, i) : null;
    if (r) {
      let v = String(r.value), j = r.next;
      if (tok[j] === 'point' && j + 1 < tok.length && (tok[j + 1] in U)) { let d = ''; j++; while (j < tok.length && tok[j] in U && U[tok[j]] < 10) { d += U[tok[j]]; j++; } v += '.' + d; }
      nums.add(v); seq.push({ v, at: i, end: j }); i = j; continue;
    }
    i++;
  }
  // "a by b" (by / times / cross) between two numbers = a dimension; the pair is stored as "a × b"
  for (let k = 0; k + 1 < seq.length; k++) {
    const a = seq[k], b = seq[k + 1]; const between = tok.slice((a.end ?? a.at + 1), b.at);
    if (between.length === 1 && ['by', 'times', 'cross', 'x'].includes(between[0])) dims.add(`${a.v} × ${b.v}`);
  }
  return { nums, dims };
}

// numbers and dimension chains found in a string shown on screen
export function screenNumbers(text) {
  const t = text.replace(/−/g, '-').replace(/(\d)\s*[x×✕]\s*(?=\d)/g, '$1 × ').replace(/ | | /g, ' ');
  const dims = []; for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?(?:\s*×\s*\d[\d,]*(?:\.\d+)?)+/g)) dims.push(m[0].replace(/,/g, '').replace(/\s*×\s*/g, ' × '));
  const nums = []; for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?/g)) nums.push({ v: m[0].replace(/,/g, '').replace(/^0+(?=\d)/, ''), at: m.index });
  return { nums, dims, normalized: t };
}
export const norm = (v) => String(Number(v)) === 'NaN' ? String(v) : String(Number(v));
