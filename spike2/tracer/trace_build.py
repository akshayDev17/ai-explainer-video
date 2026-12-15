#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Never merged. Decision D40, lever 2: the trace table is built by a script.
#
#   trace_build.py --script script.json --source README.md --lines 237-372 \
#       --numbers-log numbers.log --numbers-json numbers.json --added added-claims.md --out OUTDIR
#
# Reads the spoken narration (script.json segments, plain words, no digits) and the source section.
#   1. finds every NUMBER in the narration: digits, cardinals ("one hundred thirty-eight million", "four thousand, ninety-six"),
#      decimals ("one point seven"), percent, ordinals, "A by B" sizes, "A over B" ratios, "X squared" powers, years;
#   2. for each, lists candidate source lines (a number token with the same value in any written form), ranks them by word overlap
#      between the narration sentence and the source line window, quotes the line, and gives a match kind:
#        exact                    the value is a digit literal in the source and the narration says it as a plain number
#        spoken-form-normalised   needed a non-literal mapping: "A by B" <-> A×B, number word or ordinal in the source, X squared <-> X^2,
#                                 "A over B" <-> \frac{A}{B}, "N million" <-> "N" (million), percent <-> %
#        derived                  not in the source section; value found in numbers.log / numbers.json (link to the log line)
#        ADDED:<type>             not in source or log; an ADDED row (added-claims.md) of the same segment carries the number
#        UNTRACED                 none of the above (the check that fails: exit code 1)
#   3. every narration sentence with no number is listed as "needs agent trace" with its nearest source lines (word overlap).
# The script cannot judge a definition or a non-numeric claim; it only ranks lines for the agent to read.
import re, sys, os, json, math, argparse
from fractions import Fraction

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90}
SCALES = {"thousand": 10**3, "million": 10**6, "billion": 10**9}
ORD = {"first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5, "sixth": 6, "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10, "twice": 2}
ONEV = {w: i for i, w in enumerate(ONES)}
OPS = {"times": "*", "plus": "+", "minus": "-", "over": "/"}
STOP = set("""the and for that this with from are was were has have had not but you your our their its his her they them then than
 into onto out all any can will would could should may might must one two three four five six seven eight nine ten each every
 which what when where why how who whom whose also only just more most less same such very here there about above below
 over under between through per via use used uses using call called let say says said take taken goes gets got get put set
 now next first second third last again once both either neither whether because since while until unless""".split())

def stem(w):
    for suf in ("ing", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf): return w[: -len(suf)]
    return w
def content_words(text):
    return [stem(w) for w in re.findall(r"[a-z]+", text.lower()) if len(w) >= 3 and w not in STOP]

# ------------------------------------------------------------------ narration numbers
def tokenize(text):
    return [(m.group(0), m.start(), m.end()) for m in re.finditer(r"[A-Za-z]+|'[a-z]+|\d[\d,]*(?:\.\d+)?|[,.;:?!]", text)]

def parse_cardinal(toks, i):
    """parse a run of cardinal words starting at toks[i]. returns (value, next_index) or None."""
    total, cur, j, prev, any_ = 0, 0, i, None, False
    while j < len(toks):
        w = toks[j][0].lower()
        if w in ONEV:
            v = ONEV[w]
            if prev in ("ones", "teens") or (prev == "tens" and v >= 10) or (prev == "hundred" and v == 0): break
            cur += v; prev = "ones" if v < 10 else "teens"; any_ = True
        elif w in TENS:
            if prev in ("ones", "teens", "tens"): break
            cur += TENS[w]; prev = "tens"; any_ = True
        elif w == "hundred":
            if prev not in ("ones",) or cur == 0 or cur >= 10: break
            cur *= 100; prev = "hundred"; any_ = True
        elif w in SCALES:
            if not any_ or prev == "scale": break
            total += cur * SCALES[w]; cur = 0; prev = "scale"
        elif w == "," and prev == "scale" and j + 1 < len(toks) and (toks[j + 1][0].lower() in ONEV or toks[j + 1][0].lower() in TENS):
            j += 1; continue
        else: break
        j += 1
    if not any_: return None
    return total + cur, j

def number_mentions(text):
    """-> list of mention dicts for one sentence (text offsets relative to text)."""
    toks = tokenize(text); out = []; i = 0
    while i < len(toks):
        w, s, e = toks[i]; lw = w.lower()
        m = None
        if re.fullmatch(r"\d[\d,]*(?:\.\d+)?", w):  # digits typed in the narration (a fault copy may contain them)
            v = float(w.replace(",", "")); m = dict(value=int(v) if v == int(v) else v, form="digits", end=i + 1)
        elif lw in ORD and lw != "second" or (lw == "second" and i + 1 < len(toks) and toks[i + 1][0].lower() in ("layer", "layers", "convolution", "unit", "pool", "stage", "part", "step", "one", "network")):
            m = dict(value=ORD[lw], form="ordinal", end=i + 1)
        elif lw in ONEV or lw in TENS:
            r = parse_cardinal(toks, i)
            if r:
                v, j = r
                # year: "twenty fifteen", "twenty ten" = tens-word 19/20 followed by a two-digit run, not joined by scale/hundred
                if v in (19, 20) and j < len(toks):
                    r2 = parse_cardinal(toks, j)
                    if r2 and 10 <= r2[0] <= 99 and toks[j][0].lower() not in ("hundred",) and toks[j - 1][0].lower() in ("nineteen", "twenty"):
                        m = dict(value=v * 100 + r2[0], form="year", end=r2[1])
                if m is None:
                    form = "cardinal"
                    # decimal: "<run> point <digit words>"
                    if j + 1 < len(toks) and toks[j][0].lower() == "point" and toks[j + 1][0].lower() in ONEV and ONEV[toks[j + 1][0].lower()] < 10:
                        k, digs = j + 1, ""
                        while k < len(toks) and toks[k][0].lower() in ONEV and ONEV[toks[k][0].lower()] < 10: digs += str(ONEV[toks[k][0].lower()]); k += 1
                        v = float(f"{v}.{digs}"); j = k; form = "decimal"
                    m = dict(value=v, form=form, end=j)
        if m is None: i += 1; continue
        j = m["end"]; m["start"] = s; m["words_start"] = i
        # "A by B (by C)" size
        parts = [m["value"]]
        while j + 1 < len(toks) and toks[j][0].lower() == "by" and (toks[j + 1][0].lower() in ONEV or toks[j + 1][0].lower() in TENS):
            r = parse_cardinal(toks, j + 1)
            if not r: break
            parts.append(r[0]); j = r[1]
        if len(parts) > 1: m.update(form="size", parts=parts, value=parts[0])
        # "A over B" ratio
        elif j + 1 < len(toks) and toks[j][0].lower() == "over" and (toks[j + 1][0].lower() in ONEV or toks[j + 1][0].lower() in TENS):
            r = parse_cardinal(toks, j + 1)
            if r: m.update(form="ratio", parts=[m["value"], r[0]]); j = r[1]
        # unit after
        nxt = toks[j][0].lower() if j < len(toks) else ""
        if nxt == "percent" or (nxt == "percentage" and j + 1 < len(toks) and toks[j + 1][0].lower() == "points"): m["percent"] = True
        # power: "<number> squared"
        m["end_char"] = toks[j - 1][2]; m["end"] = j
        m["surface"] = text[s:m["end_char"]]
        ws = m["words_start"]
        m["near_words"] = content_words(" ".join(t[0] for t in toks[max(0, ws - 3):ws] + toks[j:j + 3]))
        m["op_before"] = OPS.get(toks[m["words_start"] - 1][0].lower()) if m["words_start"] > 0 else None
        if m["words_start"] > 1 and toks[m["words_start"] - 2][0].lower() == "divided" and toks[m["words_start"] - 1][0].lower() == "by": m["op_before"] = "/"
        out.append(m); i = j
    # powers on symbols or numbers: "<base> squared"
    for k, (w, s, e) in enumerate(toks):
        if w.lower() in ("squared", "cubed") and k > 0:
            base = toks[k - 1][0]
            out.append(dict(value=2 if w.lower() == "squared" else 3, form="power", base=base, start=toks[k - 1][1], end_char=e, surface=text[toks[k - 1][1]:e], words_start=k - 1, end=k + 1, op_before=None))
    out.sort(key=lambda m: m["start"])
    return out

# ------------------------------------------------------------------ source tokens
def clean_source_line(t):
    t = re.sub(r"\[[a-z]+\d{4}[a-z0-9]*(?:;\s*[a-z]+\d{4}[a-z0-9]*)*\]", " ", t)   # citation keys
    t = re.sub(r"`[^`]*`", " ", t)                                                   # code spans
    return t.replace("{,}", ",")

def cleaned(raw): return clean_source_line(raw)

def source_tokens(line_no, raw):
    """number tokens written in one source line: list of dicts(line, value, form, text, pos)."""
    t = cleaned(raw); out = []
    for m in re.finditer(r"(\d+)\s*[×x]\s*(\d+)(?:\s*[×x]\s*(\d+))?", t):
        parts = [int(g) for g in m.groups() if g]
        out.append(dict(line=line_no, value=parts[0], parts=parts, form="size", text=m.group(0), pos=m.start()))
    for m in re.finditer(r"\\frac\{(\d+)\}\{(\d+)\}", t):
        out.append(dict(line=line_no, value=int(m.group(1)), parts=[int(m.group(1)), int(m.group(2))], form="ratio", text=m.group(0), pos=m.start()))
    for m in re.finditer(r"(?<![A-Za-z0-9])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(st|nd|rd|th)?(%?)(?:\s*(million|billion))?", t):
        v = float(m.group(1).replace(",", "")); v = int(v) if v == int(v) else v
        form = "ordinal" if m.group(2) else ("percent" if m.group(3) else "digits")
        out.append(dict(line=line_no, value=v, form=form, text=m.group(0).strip(), scale=m.group(4), pos=m.start()))
    for m in re.finditer(r"\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|fifth|sixth|seventh|twice)\b", t, re.I):
        w = m.group(1).lower()
        out.append(dict(line=line_no, value=ONEV[w] if w in ONEV else ORD[w], form="word" if w in ONEV else "ordinal-word", text=m.group(0), pos=m.start()))
    for m in re.finditer(r"([A-Za-z]|\))\s*\^\s*\{?2\}?|([A-Za-z])²", t):
        out.append(dict(line=line_no, value=2, form="power", base=(m.group(1) or m.group(2)), text=m.group(0), pos=m.start()))
    return out

def load_source(path, lo, hi):
    lines = open(path, encoding="utf-8").read().split("\n")
    return {n: lines[n - 1] for n in range(lo, hi + 1)}

# ------------------------------------------------------------------ logs and ADDED rows
NUM = r"-?\d+(?:\.\d+)?"
def load_numbers_log(path):
    """value -> [(log line no, id, text)] using the result side ('= x', 'stated y', 'rounded ...') of each log line."""
    vals = {}
    for n, ln in enumerate(open(path, encoding="utf-8").read().split("\n"), 1):
        m = re.match(r"(OK|INFO|FAIL\w*)\s+(\S+)\s+(.*)", ln)
        if not m: continue
        rid, body = m.group(2), m.group(3)
        rhs = body.split(" = ", 1)[1] if " = " in body else body
        for x in re.findall(NUM, rhs.replace(",", "")):
            v = float(x); v = int(v) if v == int(v) else v
            vals.setdefault(v, []).append((n, rid, ln.strip()))
    return vals

def load_log_lines(path):
    out = []
    for n, ln in enumerate(open(path, encoding="utf-8").read().split("\n"), 1):
        m = re.match(r"(OK|INFO)\s+(\S+)\s+(.*)", ln)
        if not m: continue
        body = m.group(3).split(" | stated")[0].replace(",", "")
        nums = {float(x) for x in re.findall(r"\d+(?:\.\d+)?", body)}
        out.append(dict(line=n, id=m.group(2), text=ln.strip(), nums=nums))
    return out

def load_added(path):
    rows = []
    for ln in open(path, encoding="utf-8").read().split("\n"):
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) >= 5 and re.fullmatch(r"A\d+", c[0]):
            segs = {int(x) for x in re.findall(r"\d+", c[-1])}
            rows.append(dict(id=c[0], type=c[1], claim=c[2], basis=c[3], segments=segs))
    return rows

def added_numbers(claim):
    t = re.sub(r"(?<=\d),(?=\d)", "", claim) if False else claim
    toks = set()
    for x in re.findall(r"\d[\d,]*(?:\.\d+)?", t):
        v = x.replace(",", "")
        if v.endswith("."): v = v[:-1]
        if v and v != "." :
            try: f = float(v); toks.add(int(f) if f == int(f) else f)
            except ValueError: pass
        for part in x.split(","):   # "2,2,3,3,3" lists
            try: f = float(part); toks.add(int(f) if f == int(f) else f)
            except ValueError: pass
    return toks

# ------------------------------------------------------------------ matching
def close(a, b): return abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))

SRC_LINES = {}
def match_tokens(men, toks):
    """source tokens equal in value to a narration mention. returns list of (token, kind)."""
    res = []
    f = men["form"]; v = men["value"]
    for t in toks:
        if f == "size":
            if t["form"] == "size" and t["parts"][: len(men["parts"])] == men["parts"] and len(t["parts"]) >= len(men["parts"]): res.append((t, "spoken-form-normalised"))
        elif f == "ratio":
            if t["form"] == "ratio" and t["parts"] == men["parts"]: res.append((t, "spoken-form-normalised"))
        elif f == "power":
            if t["form"] == "power" and men["base"] == t["base"]: res.append((t, "spoken-form-normalised"))
        elif f == "ordinal":
            if t["form"] in ("ordinal", "ordinal-word") and t["value"] == v: res.append((t, "spoken-form-normalised"))
        else:
            cands = [v]
            if v >= 10**6 and v % 10**5 == 0: cands.append((v / 10**6) if v % 10**6 else v // 10**6)    # "N million" <-> "N ... million"
            if v >= 10**9: cands.append(v / 10**9)
            for c in cands:
                if close(t["value"], c) and t["form"] != "power" and not (t["form"] == "size"):
                    if c != v and not (t.get("scale") or re.search(r"million|billion", SRC_LINES.get(t["line"], ""))): continue
                    k = "exact"
                    if t["form"] in ("word", "ordinal-word", "ordinal") or men["form"] in ("ordinal", "year") or c != v or men.get("percent") and t["form"] != "percent": k = "spoken-form-normalised"
                    res.append((t, k)); break
    return res

CTX_CHARS = 150
def local_words(src, n, pos):
    """content words within CTX_CHARS of the token (pos in line n), looking across the neighbouring lines (source lines are hard-wrapped; some are very long)."""
    pre = " ".join(strip_md_raw(src.get(k, "")) for k in (n - 1,)) + " "
    cur = cleaned(src[n]); post = " " + strip_md_raw(src.get(n + 1, ""))
    text = pre + cur + post; c = len(pre) + pos
    return set(content_words(strip_md_raw(text[max(0, c - CTX_CHARS): c + CTX_CHARS])))

def strip_md_raw(t): return clean_source_line(t)

def adjacency(men, src, n, pos):
    """content words within 3 narration tokens of the number that also stand within 45 characters of the source token (a small number needs this)."""
    t = cleaned(src[n]); w = set(content_words(strip_md_raw(t[max(0, pos - 45): pos + 45])))
    if pos < 45 and n - 1 in src: w |= set(content_words(strip_md_raw(src[n - 1][-(45 - pos):])))
    if pos + 45 > len(t) and n + 1 in src: w |= set(content_words(strip_md_raw(src[n + 1][:pos + 45 - len(t)])))
    return len(set(men.get("near_words", [])) & w)

def ranked_context(sent_words, nb_words, local, idf):
    """idf-weighted word overlap between the sentence (weight 1) / the neighbouring sentences (0.4) and the source words around the token."""
    s = sum(idf.get(w, 1.0) for w in set(sent_words) & local)
    s += 0.4 * sum(idf.get(w, 1.0) for w in (set(nb_words) - set(sent_words)) & local)
    return s

def strip_md(t): return re.sub(r"\s+", " ", re.sub(r"\$|\\[a-zA-Z]+|[*_`>]|\{|\}", " ", clean_source_line(t))).strip()

def build(a):
    lo, hi = map(int, a.lines.split("-"))
    src = load_source(a.source, lo, hi)
    SRC_LINES.update(src)
    stoks = {n: source_tokens(n, t) for n, t in src.items()}
    log_vals = load_numbers_log(a.numbers_log); log_lines = load_log_lines(a.numbers_log)
    added = load_added(a.added)
    # idf over source windows (line +- 1)
    win = {n: set(content_words(" ".join(strip_md(src.get(k, "")) for k in (n - 1, n, n + 1)))) for n in src}
    df = {}
    for n in win:
        for w in win[n]: df[w] = df.get(w, 0) + 1
    idf = {w: math.log((len(win) + 1) / (c + 0.5)) for w, c in df.items()}
    line_words = {n: set(content_words(strip_md(src[n]))) for n in src}
    script = json.load(open(a.script))
    sentences, mentions = [], []
    for si, seg in enumerate(script["segments"], 1):
        parts = [(m.group(0), m.start()) for m in re.finditer(r"[^.?!]+(?:[.?!]+|$)", seg["text"].strip())]
        for k, (txt, off) in enumerate(parts, 1):
            txt = txt.strip()
            if not txt: continue
            sentences.append(dict(seg=si, key=seg["key"], idx=k, text=txt, sid=f"{seg['key'].split('-')[-1]}.{k}"))
    for s in sentences: s["words"] = content_words(s["text"])
    for i, s in enumerate(sentences):
        s["nb_words"] = [w for j in (i - 1, i + 1) if 0 <= j < len(sentences) and sentences[j]["seg"] == s["seg"] for w in sentences[j]["words"]]
        s["mentions"] = number_mentions(s["text"])
    def run_pass(prior):
        mentions = []
        for s in sentences:
            V = {float(x) for m in s["mentions"] if m["form"] not in ("power",) for x in (m["parts"] if m.get("parts") else [m["value"]])}
            arith = bool(re.search(r"\b(times|plus|minus|divided|equals?|makes?|gives?|over|squared|check|so|which is|is)\b", s["text"]))
            s["arith_links"] = sorted((ll for ll in log_lines if arith and len(V & ll["nums"]) >= 2), key=lambda ll: -len(V & ll["nums"]))[:4] if len(V) >= 2 else []
            for mi, m in enumerate(s["mentions"], 1):
                mid = f"{s['sid']}.n{mi}"
                cands = []
                for n in src:
                    for tok, kind in match_tokens(m, stoks[n]):
                        cands.append(dict(line=n, kind=kind, tok=tok["text"], pos=tok["pos"], form=tok["form"]))
                # best token per line
                byline = {}
                for c in cands:
                    if c["line"] not in byline or (byline[c["line"]]["kind"] != "exact" and c["kind"] == "exact"): byline[c["line"]] = c
                for n, c in byline.items():
                    c["adj"] = adjacency(m, src, n, c["pos"])
                    c["score"] = round(ranked_context(s["words"], s["nb_words"], local_words(src, n, c["pos"]), idf) + 3.0 * min(c["adj"], 2), 2)
                for n, c in byline.items():
                    e = (prior or {}).get(s["sid"])
                    c["rank"] = c["score"] + (6.0 * math.exp(-abs(n - e) / 8.0) if e is not None else 0.0)
                ranked = sorted(byline.values(), key=lambda c: (-c["rank"], c["line"]))
                rec = dict(id=mid, sid=s["sid"], seg=s["key"], surface=m["surface"], value=m["value"], form=m["form"], parts=m.get("parts"), percent=m.get("percent", False),
                           op_before=m.get("op_before"), candidates=ranked[:4], n_candidates=len(ranked))
                # numbers.log (derived): the result side of each log line
                specific = (m["form"] in ("size", "ratio", "decimal", "year") or (isinstance(m["value"], (int, float)) and m["value"] >= 20) or m.get("percent"))
                lv = []
                for x in ([m["value"]] if m["form"] not in ("size", "ratio", "power") else []):
                    for key, hits in log_vals.items():
                        if close(key, x) or (m["value"] >= 10**6 and close(key, m["value"] / (10**6 if m["value"] < 10**9 else 10**9))): lv.extend(hits)
                small = isinstance(m["value"], int) and m["value"] < 100 and m["form"] not in ("decimal", "year")
                if small: lv = []                                     # a small integer is in too many log lines to say anything by value alone
                rec["log"] = [dict(line=h[0], id=h[1], text=h[2]) for h in lv[:3]]
                mv = [float(x) for x in (m["parts"] if m.get("parts") else [m["value"]])]
                rec["arith_log"] = [dict(line=ll["line"], id=ll["id"], text=ll["text"]) for ll in s["arith_links"] if any(x in ll["nums"] for x in mv)][:2]
                if rec["arith_log"] and not rec["log"]: rec["log"] = rec["arith_log"]
                # ADDED rows of this segment carrying the number
                addrows = []
                vals_needed = m.get("parts") if m["form"] in ("size", "ratio") else [m["value"]]
                for r in added:
                    if s["seg"] in r["segments"]:
                        an = added_numbers(r["claim"])
                        if m["form"] != "power" and any(any(close(x, y) for y in an) for x in vals_needed): addrows.append(dict(id=r["id"], type=r["type"]))
                rec["added"] = addrows
                # local derivation: value = a op b of other mentions in the sentence (secondary evidence only)
                others = [x["value"] for x in s["mentions"] if x is not m and x["form"] not in ("size", "power", "ratio")]
                rec["derived_local"] = any(close(r, m["value"]) for x in others for y in others for r in (x * y, x + y, x - y, (x / y if y else None)) if r is not None and m["value"] not in (x, y))
                best = ranked[0] if ranked else None
                ctx_ok = bool(best and best["score"] >= a.ctx_threshold and (specific or best.get("adj", 0) >= 1))
                arith_ctx = bool(re.search(r"\b(times|plus|minus|divided|equals?|makes?|gives?|over|squared|is)\b", s["text"]))
                log_strong = bool(rec["log"]) and (specific or arith_ctx)
                if m["form"] == "ordinal":
                    if best: rec["status"] = "TRACED"; rec["kind"] = "spoken-form-normalised"
                    else: rec["status"] = "LABEL"; rec["kind"] = None            # signposting ordinal ('First, ...') with no ordinal in the source
                elif m["form"] == "power":
                    rec["status"] = "TRACED" if best else "UNTRACED"; rec["kind"] = "spoken-form-normalised" if best else None
                elif best and (ctx_ok or specific) and not (log_strong and not ctx_ok):
                    rec["status"] = "TRACED"; rec["kind"] = best["kind"]
                elif log_strong:
                    rec["status"] = "TRACED"; rec["kind"] = "derived"
                elif best:
                    rec["status"] = "WEAK"; rec["kind"] = best["kind"]       # small value present in the section, but no line shares context
                elif rec["added"]:
                    rec["status"] = "ADDED"; rec["kind"] = "ADDED:" + rec["added"][0]["type"]
                elif rec["log"]:
                    rec["status"] = "TRACED"; rec["kind"] = "derived"
                elif m["form"] in ("size", "ratio") and all(any(match_tokens(dict(form="cardinal", value=x), stoks[n]) for n in src) for x in m["parts"]):
                    rec["status"] = "WEAK"; rec["kind"] = None; rec["note"] = "a size/ratio in the narration, but only its parts are in the source (not written as a size/ratio)"
                else:
                    rec["status"] = "UNTRACED"; rec["kind"] = None
                if rec["status"] == "UNTRACED" and rec["derived_local"]: rec["note"] = "equals arithmetic on the sentence's own numbers, but there is no log entry"
                if rec["status"] == "TRACED" and rec["kind"] != "derived" and rec["log"] and specific: rec["also_derived"] = True
                mentions.append(rec)
        return mentions
    # pass 1: context only. anchors = best lines of the sentences' specific, source-traced numbers; pass 2 adds a proximity prior (the narration follows the source's order)
    m1 = run_pass(None)
    anch = {}
    for m in m1:
        if m["status"] == "TRACED" and m["kind"] in ("exact", "spoken-form-normalised") and m["candidates"] and (m["form"] in ("size", "ratio", "decimal", "year") or (m["form"] == "cardinal" and m["value"] >= 20)) and m["candidates"][0]["score"] >= a.ctx_threshold * 2:
            anch.setdefault(m["sid"], []).append(m["candidates"][0]["line"])
    order = [x["sid"] for x in sentences]; prior = {}
    for i, sid in enumerate(order):
        near = [l for j in range(max(0, i - 4), min(len(order), i + 5)) for l in anch.get(order[j], [])]
        if near: near.sort(); prior[sid] = near[len(near) // 2]
    mentions = run_pass(prior) if a.prior else m1
    # sentences without any number: nearest source lines
    needs = []
    for s in sentences:
        if s["mentions"]: continue
        sw = set(s["words"]) | ({w for w in s["nb_words"]} and set())
        scored = []
        for n in src:
            w = set(content_words(" ".join(strip_md(src.get(k, "")) for k in (n, n + 1))))
            sc = sum(idf.get(x, 1.0) for x in sw & w)
            if sc: scored.append((round(sc, 2), n))
        scored.sort(key=lambda x: (-x[0], x[1]))
        top = []
        for sc, n in scored:
            if all(abs(n - t[1]) > 1 for t in top): top.append((sc, n))
            if len(top) == 3: break
        added_hint = None
        best_a = 0
        for r in added:
            if s["seg"] in r["segments"]:
                ov = len(set(content_words(r["claim"])) & set(s["words"])) / max(1, len(set(s["words"])))
                if ov > best_a: best_a, added_hint = ov, r
        needs.append(dict(sid=s["sid"], seg=s["key"], text=s["text"], nearest=[dict(line=n, score=sc, quote=strip_md(src[n])[:110]) for sc, n in top],
                          added_hint=dict(id=added_hint["id"], type=added_hint["type"], overlap=round(best_a, 2)) if added_hint and best_a >= 0.34 else None))
    return dict(source_lines=[lo, hi], sentences=[dict(sid=s["sid"], seg=s["key"], text=s["text"], n_mentions=len(s["mentions"])) for s in sentences],
                mentions=mentions, needs_agent=needs, src={n: src[n] for n in src})

def quote(R, c, w=45):
    t = cleaned(R["src"][c["line"]]); p = c.get("pos", 0)
    return ("..." if p > w else "") + strip_md(t[max(0, p - w): p + len(c["tok"]) + w])

def load_resolutions(path):
    """agent decisions, one per line: '<sentence id or mention id>  L246 | L246-247 | ADDED A07 | C (connective)  [# comment]'"""
    out = {}
    if path:
        for ln in open(path, encoding="utf-8"):
            ln = ln.split("#")[0].strip()
            if ln: k, _, v = ln.partition(" "); out[k] = v.strip()
    return out

def write_report(R, outdir, a):
    RES = load_resolutions(a.resolutions)
    M, N_all = R["mentions"], R["needs_agent"]
    N = [n for n in N_all if n["sid"] not in RES]
    open_weak = [m for m in M if m["status"] in ("WEAK", "LABEL") and m["id"] not in RES]
    R["open"] = dict(needs_agent=len(N), weak=len(open_weak), resolved=len(RES))
    cnt = lambda st: sum(1 for m in M if m["status"] == st)
    untraced = [m for m in M if m["status"] == "UNTRACED"]
    weak = [m for m in M if m["status"] == "WEAK" and m["id"] not in RES]
    kinds = {}
    for m in M:
        if m["status"] in ("TRACED", "ADDED"): kinds[m["kind"]] = kinds.get(m["kind"], 0) + 1
    L = [f"# Trace table (built by trace_build.py, PROTOTYPE - throwaway): narration numbers to source lines {R['source_lines'][0]}-{R['source_lines'][1]}", "",
         f"{len(R['sentences'])} sentences in {len({s['seg'] for s in R['sentences']})} segments; {len(M)} number mentions; "
         f"TRACED {cnt('TRACED')}, ADDED {cnt('ADDED')}, WEAK {len(weak)}, ordinal LABEL {cnt('LABEL')}, UNTRACED {len(untraced)}.",
         f"Kinds among traced: " + ", ".join(f"{k} {v}" for k, v in sorted(kinds.items())) + ".",
         f"Sentences with no number (cannot be judged by the script, 'needs agent trace'): {len(N_all)} of {len(R['sentences'])} = {100 * len(N_all) / len(R['sentences']):.1f}%; agent decisions loaded: {len(RES)}; still open: {len(N)} sentences, {len(open_weak)} number mentions.", ""]
    L += ["## UNTRACED numbers (the check that fails)", ""]
    if untraced:
        for m in untraced:
            L.append(f"- **UNTRACED** {m['sid']} `{m['surface']}` = {m['value']}" + (f" ({m['note']})" if m.get("note") else "") + f": {next(s['text'] for s in R['sentences'] if s['sid'] == m['sid'])[:140]!r}")
    else: L.append("none")
    L += ["", "## WEAK numbers: a small value that is in the section, but no nearby source word shares context with the sentence (agent decides)", ""]
    for m in weak: L.append(f"- {m['sid']} `{m['surface']}` = {m['value']}; best line {m['candidates'][0]['line']} (context score {m['candidates'][0]['score']}); {len(m['candidates'])}+ candidates")
    L += ["", "## Every number mention", "", "| mention | spoken | value | kind | status | best source line(s) | quoted source text | numbers.log / ADDED |", "|---|---|---|---|---|---|---|---|"]
    for m in M:
        c = m["candidates"]; lines = ", ".join(str(x["line"]) for x in c[:3]) if c else "-"
        q = quote(R, c[0]) if c else ""
        lg = "; ".join(f"log:{h['line']} {h['id']}" for h in m["log"][:2]) + ("; " if m["log"] and m["added"] else "") + "; ".join(f"{h['id']} ({h['type']})" for h in m["added"][:2])
        L.append(f"| {m['id']} | {m['surface']} | {m['value'] if m['form'] not in ('size', 'ratio') else 'x'.join(map(str, m['parts']))} | {m['kind'] or '-'}{' (+derived)' if m.get('also_derived') else ''} | {m['status']} | {lines} | `{q.replace('|', '/')}` | {lg} |")
    if RES:
        L += ["", "## Resolved by the agent (decision file)", ""] + [f"- {k}: {v}" for k, v in RES.items()]
    L += ["", f"## Needs agent trace: {len(N)} sentences with no number (nearest source lines by word overlap, then nearest ADDED row if its overlap is at least 0.34)", ""]
    for n in N:
        near = "; ".join(f"{x['line']} ({x['score']}) {x['quote'][:70]}" for x in n["nearest"][:2])
        L.append(f"- {n['sid']} {n['text']}  -> {near}" + (f"  [ADDED? {n['added_hint']['id']} {n['added_hint']['type']} overlap {n['added_hint']['overlap']}]" if n["added_hint"] else ""))
    open(os.path.join(outdir, "trace-table-built.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    json.dump(R, open(os.path.join(outdir, "trace-build.json"), "w"), indent=1, ensure_ascii=False)
    return untraced

def main():
    p = argparse.ArgumentParser()
    for k in ("script", "source", "lines", "numbers-log", "numbers-json", "added", "out"): p.add_argument("--" + k, required=True)
    p.add_argument("--resolutions", default=None, help="file of agent decisions for needs-agent sentences and WEAK mentions")
    p.add_argument("--require-resolved", action="store_true", help="exit 2 while any needs-agent sentence or WEAK mention is unresolved")
    p.add_argument("--ctx-threshold", type=float, default=4.0)
    p.add_argument("--prior", type=int, default=1, help="1 = second pass with a proximity prior from the sentences' anchored numbers")
    a = p.parse_args(); a.numbers_log = a.__dict__["numbers_log"]
    os.makedirs(a.out, exist_ok=True)
    R = build(a); un = write_report(R, a.out, a)
    M = R["mentions"]
    print(f"trace_build: {len(R['sentences'])} sentences, {len(M)} mentions, TRACED {sum(m['status']=='TRACED' for m in M)}, ADDED {sum(m['status']=='ADDED' for m in M)}, "
          f"WEAK {sum(m['status']=='WEAK' for m in M)}, LABEL {sum(m['status']=='LABEL' for m in M)}, UNTRACED {len(un)}; needs-agent sentences {len(R['needs_agent'])}")
    for m in un: print(f"UNTRACED {m['sid']} {m['surface']!r} = {m['value']}" + (f" ({m['note']})" if m.get('note') else ""))
    o = R["open"]; print(f"open for the agent: {o['needs_agent']} sentences, {o['weak']} number mentions ({o['resolved']} decisions loaded)")
    sys.exit(1 if un else (2 if a.require_resolved and (o["needs_agent"] or o["weak"]) else 0))

if __name__ == "__main__": main()
