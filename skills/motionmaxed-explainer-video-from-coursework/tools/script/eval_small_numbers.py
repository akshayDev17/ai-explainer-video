#!/usr/bin/env python3
# Evaluate the small-number check (D43): before (trace_build.py --small-max -1) and after, on one script.
#   eval_small_numbers.py <before trace-build.json> <after trace-build.json> <before eval.json (eval_trace_build.py)>
# Prints markdown: counts before and after, where the WEAK cardinals and the mentions the hand table lacked went, the attached ones that are not
# traced, the share of small-number mentions classified as attached, and 10 examples (fragments of 4 to 8 words) of each class.
import json, sys
from collections import Counter
B0 = json.load(open(sys.argv[1])); B1 = json.load(open(sys.argv[2])); E0 = json.load(open(sys.argv[3]))
def counts(B):
    M = B["mentions"]; c = Counter(); k = Counter()
    for m in M:
        c[m["status"]] += 1
        if m["status"] == "TRACED": k[m["kind"]] += 1
    return c, k
c0, k0 = counts(B0); c1, k1 = counts(B1)
print(f"### Counts of the {len(B1['mentions'])} number mentions, before and after\n")
print("| | before (--small-max -1) | after (D43) |\n|---|---|---|")
rows = [("exact", k0["exact"], k1["exact"]), ("spoken-form-normalised", k0["spoken-form-normalised"], k1["spoken-form-normalised"]), ("derived", k0["derived"], k1["derived"]),
        ("ADDED", c0["ADDED"], c1["ADDED"]), ("WEAK", c0["WEAK"], c1["WEAK"]), ("ordinal LABEL", c0["LABEL"], c1["LABEL"]), ("UNTRACED", c0["UNTRACED"], c1["UNTRACED"]), ("IGNORED", c0["IGNORED"], c1["IGNORED"])]
for r in rows: print(f"| {r[0]} | {r[1]} | {r[2]} |")
print(f"| total | {sum(r[1] for r in rows)} | {sum(r[2] for r in rows)} |\n")
A = {m["id"]: m for m in B1["mentions"]}; O = {m["id"]: m for m in B0["mentions"]}
def bucket(m):
    sm = m.get("small")
    if not sm: return "outside D43 scope (size, decimal, 6 or more...)"
    if sm["cls"] == "attached":
        return {"TRACED": "attached, TRACED", "ADDED": "attached, ADDED", "WEAK": "attached, WEAK", "UNTRACED": "attached, UNTRACED"}[m["status"]]
    if sm["cls"] == "incidental": return "incidental, IGNORED"
    return f"{sm['cls']}, status as before ({m['status']})"
new = E0["new"]
print(f"### The {len(new)} mentions the hand table lacked (cardinals 0 to 5, ordinals, powers), by bucket after D43\n")
b = Counter(bucket(A[m["id"]]) for m in new)
for k_, v in sorted(b.items(), key=lambda x: -x[1]): print(f"- {k_}: {v}")
card = [m for m in new if m["form"] == "cardinal"]; w21 = [m for m in card if O[m["id"]]["status"] == "WEAK"]
print(f"\nOf these, {len(card)} are cardinals; {len(w21)} of them were WEAK before. After D43:\n")
b = Counter(bucket(A[m["id"]]) for m in w21)
for k_, v in sorted(b.items(), key=lambda x: -x[1]): print(f"- {k_}: {v}")
print(f"\nThe {len(w21)} WEAK cardinals, one by one (id, fragment, before -> after):\n")
for m in w21:
    a = A[m["id"]]; print(f"- {m['id']} '{(a.get('small') or {}).get('frag', m['surface'])}': WEAK -> {a['status']} ({bucket(a)})")
w0 = [m for m in B0["mentions"] if m["status"] == "WEAK"]
print(f"\nAll {len(w0)} WEAK mentions before: after D43\n")
b = Counter(bucket(A[m["id"]]) for m in w0)
for k_, v in sorted(b.items(), key=lambda x: -x[1]): print(f"- {k_}: {v}")
print("\n### Attached small numbers that are not traced (WEAK or UNTRACED) after D43\n")
for m in B1["mentions"]:
    sm = m.get("small")
    if sm and sm["cls"] == "attached" and m["status"] in ("WEAK", "UNTRACED"):
        print(f"- {m['id']} '{sm['frag']}' = {m['value']}: {m['status']}; {m.get('note', '')}")
print("\n### Attached but traced only to an ADDED row\n")
for m in B1["mentions"]:
    sm = m.get("small")
    if sm and sm["cls"] == "attached" and m["status"] == "ADDED": print(f"- {m['id']} '{sm['frag']}' = {m['value']}: {m['kind']} {m['added'][0]['id']}")
sm = [m for m in B1["mentions"] if m.get("small")]
cl = Counter(m["small"]["cls"] for m in sm)
print(f"\n### Share of small-number mentions by class ({len(sm)} mentions of {len(B1['mentions'])} in scope: cardinal 0 to 10, ordinal, power)\n")
for k_ in ("attached", "operand", "unbound", "incidental"): print(f"- {k_}: {cl[k_]} ({100 * cl[k_] / len(sm):.1f}%)")
pw = sum(1 for m in sm if m["form"] == "power")
print(f"- (attached includes {pw} powers such as 'C squared', traced as before)")
print(f"- attached outcome: " + ", ".join(f"{s} {sum(1 for m in sm if m['small']['cls'] == 'attached' and m['status'] == s)}" for s in ("TRACED", "ADDED", "WEAK", "UNTRACED")))
print("\n### Ten examples of each class (every n-th mention in the narration order, fragment of 4 to 8 words)\n")
def pick(L, n=10):
    if len(L) <= n: return L
    step = len(L) / n; return [L[int(i * step)] for i in range(n)]
for title, sel in (("attached, traced", lambda m: m["small"]["cls"] == "attached" and m["form"] != "power" and m["status"] in ("TRACED", "ADDED")),
                   ("attached, WEAK", lambda m: m["small"]["cls"] == "attached" and m["status"] == "WEAK"),
                   ("incidental (ignored)", lambda m: m["small"]["cls"] == "incidental"),
                   ("formula operand (traced as before)", lambda m: m["small"]["cls"] == "operand"),
                   ("no noun bound (traced as before)", lambda m: m["small"]["cls"] == "unbound")):
    L = [m for m in sm if sel(m)]
    print(f"**{title}** ({len(L)} in all)\n")
    for m in pick(L): print(f"- {m['id']} '{m['small']['frag']}' ({m['status']}" + (f", {m['small']['reason']}" if m['small']['cls'] != 'attached' else f", noun {', '.join(m['small']['heads'][:2]) or m['small']['sym']}") + ")")
    print()
