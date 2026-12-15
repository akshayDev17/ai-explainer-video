#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Recomputes every derived number stated in the narration of
# module 08 section 3. Usage: numbers.py <outdir>  -> numbers.log, numbers.json ({A-id: [values]}); exit 1 on any mismatch.
import sys, json, os
from fractions import Fraction
out = sys.argv[1]
log, nj, bad = [], {}, []

def chk(aid, label, value, stated, nd=None, also=()):
    v = round(value, nd) if nd is not None else value
    ok = (v == stated)
    log.append(f"{'OK  ' if ok else 'FAIL'} {aid:4} {label} = {value!r}" + (f" -> rounded {nd}dp {v!r}" if nd is not None else "") + f" | stated {stated!r}")
    if not ok: bad.append((aid, label, v, stated))
    nj.setdefault(aid, [])
    for x in (stated, *also):
        if x not in nj[aid]: nj[aid].append(x)

# receptive field (T23, T24, A18)
chk("A18", "RF after 1 layer 3x3 s1: 1+2*1", 1 + 2 * 1, 3)
chk("A18", "RF after 2 layers: 1+2*2", 1 + 2 * 2, 5)
chk("A18", "RF after 3 layers: 1+2*3", 1 + 2 * 3, 7)
chk("A17", "per-layer growth (k-1)*1 with k=3", (3 - 1) * 1, 2, also=(3, 1))
# weights on the example (A20)
chk("A20", "64*64", 64 * 64, 4096)
chk("A20", "9*64*64", 9 * 64 * 64, 36864)
chk("A20", "3 layers: 3*36864", 3 * 36864, 110592)
chk("A20", "7x7 layer: 49*64*64", 49 * 64 * 64, 200704)
chk("A20", "difference 200704-110592", 200704 - 110592, 90112)
chk("A20", "ratio 110592/200704 as percent (rounded to whole)", 100 * 110592 / 200704, 55, nd=0)
chk("A20", "9*4096 equals 9*64*64 (consistency)", 9 * 4096, 36864)
# general ratio rho(m) = 9m/(2m+1)^2 (T33)
rho = lambda m: Fraction(9 * m, (2 * m + 1) ** 2)
chk("A20", "rho(2) exact fraction", rho(2), Fraction(18, 25))
chk("A20", "rho(2) decimal", float(rho(2)), 0.72, nd=2)
chk("A20", "rho(3) exact fraction", rho(3), Fraction(27, 49))
chk("A20", "rho(3) decimal", float(rho(3)), 0.551, nd=3)
# algebra of step five (A25, A26, A27); exact integer identities over a range
ids = all((2 * m + 1) ** 2 - 9 * m == 4 * m * m - 5 * m + 1 == (4 * m - 1) * (m - 1) for m in range(1, 2001))
chk("A25", "(2m+1)^2-9m == 4m^2-5m+1 == (4m-1)(m-1) for m=1..2000", ids, True)
chk("A25", "(2m+1)^2 == 4m^2+4m+1 for m=1..2000", all((2 * m + 1) ** 2 == 4 * m * m + 4 * m + 1 for m in range(1, 2001)), True, also=(4, 5, 1, 9, 2))
chk("A25", "rho(m)<1 for m=2..2000 (exact)", all(rho(m) < 1 for m in range(2, 2001)), True)
chk("A26", "rho(1) == 1 exactly (factor m-1 is zero)", rho(1), Fraction(1), also=(1,))
chk("A27", "m(2m+3)^2-(m+1)(2m+1)^2 == 4m^2+4m-1 for m=1..2000", all(m * (2 * m + 3) ** 2 - (m + 1) * (2 * m + 1) ** 2 == 4 * m * m + 4 * m - 1 for m in range(1, 2001)), True, also=(4, 1, 2, 3))
chk("A27", "4m^2+4m-1 at m=1", 4 + 4 - 1, 7)
chk("A27", "rho(m+1)<rho(m) for m=1..2000 (exact)", all(rho(m + 1) < rho(m) for m in range(1, 2001)), True)
# VGG quotes (A28)
chk("A28", "49/27 = 1.8148 -> 81% more", round(100 * (49 / 27 - 1)), 81, also=(1.81, 49, 27))
chk("A28", "49/27 two decimals", 49 / 27, 1.81, nd=2)
chk("T39", "saving at m=2: 1-0.72 as percent", 100 * (1 - 0.72), 28, nd=0)
# unequal width (A29)
chk("A29", "pair cost 9CC'+9C'C coefficient", 9 + 9, 18)
chk("A29", "break-even C'/C = 25/18", 25 / 18, 1.39, nd=2, also=(9, 25))
# ReLU construction (A30)
relu = lambda x: max(0.0, x)
c = lambda e: relu(e) - relu(e - 1)
u = lambda e1, e2: relu(c(e1) + c(e2) - 1.5)
chk("A30", "u(e=(1,1))", u(1, 1), 0.5, also=(1, 1.5))
chk("A30", "c(1),c(1) are 1,1", (c(1), c(1)), (1.0, 1.0))
chk("A30", "u(e=(5,0))", u(5, 0), 0.0, also=(5, 0))
chk("A30", "u(e=(100,0))", u(100, 0), 0.0, also=(100,))
chk("A30", "c(5),c(0)=1,0 and 1-1.5 = -0.5 before ReLU", (c(5), c(0), 1 - 1.5), (1.0, 0.0, -0.5))
chk("A30", "blank patch u(0,0)", u(0, 0), 0.0)
chk("A30", "either edge alone, any strength 0..1e6, silent", all(u(s, 0) == 0 and u(0, s) == 0 for s in (0, 0.5, 1, 5, 100, 1e6)), True)
chk("A30", "clipped c(e) is e clipped to [0,1] for e in -3..3 step .25", all(abs(c(e) - min(max(e, 0), 1)) < 1e-12 for e in [x / 4 for x in range(-12, 13)]), True)
# VGG-16 / VGG-19 parameter counts and layer counts (T18, T19)
def vgg(cfg):
    p, cin, nconv = 0, 3, 0
    for x in cfg:
        if x == "M": continue
        p += 9 * cin * x + x; cin = x; nconv += 1
    p += 7 * 7 * 512 * 4096 + 4096 + 4096 * 4096 + 4096 + 4096 * 1000 + 1000
    return p, nconv + 3
D = [64, 64, "M", 128, 128, "M", 256, 256, 256, "M", 512, 512, 512, "M", 512, 512, 512, "M"]
E = [64, 64, "M", 128, 128, "M", 256, 256, 256, 256, "M", 512, 512, 512, 512, "M", 512, 512, 512, 512, "M"]
Acfg = [64, "M", 128, "M", 256, 256, "M", 512, 512, "M", 512, 512, "M"]
pD, lD = vgg(D); pE, lE = vgg(E); pA, lA = vgg(Acfg)
chk("T19", "configuration D parameter count in millions", pD / 1e6, 138, nd=0)
chk("T19", "configuration E parameter count in millions", pE / 1e6, 144, nd=0)
chk("T19", "weight layers D, E", (lD, lE), (16, 19))
chk("T18", "weight layers A (11) and E (19)", (lA, lE), (11, 19))
log.append(f"INFO  VGG-16 params {pD:,}; VGG-19 {pE:,}; A {pA:,}")
# activation values (A35, A36, T76)
chk("A36", "224*224*64", 224 * 224 * 64, 3211264)
chk("A36", "stage 1: two convs", 2 * 224 * 224 * 64, 6422528)
s3 = 56 * 56 * 256; s4 = 28 * 28 * 512; s5 = 14 * 14 * 512
chk("A36", "56*56*256", s3, 802816); chk("A36", "stage 3: 3 convs", 3 * s3, 2408448)
chk("A36", "28*28*512", s4, 401408); chk("A36", "stage 4: 3 convs", 3 * s4, 1204224)
chk("A36", "14*14*512", s5, 100352); chk("A36", "stage 5: 3 convs", 3 * s5, 301056)
chk("A36", "stages 3-5 sum", 3 * (s3 + s4 + s5), 3913728)
chk("A36", "stage 1 > stages 3-5 together", 6422528 > 3913728, True)
chk("A35", "conv layers per stage (2,2,3,3,3) sum + 3 FC = 16", sum((2, 2, 3, 3, 3)) + 3, 16, also=(3, 64, 224, 56, 256, 28, 512, 14))
# PartSight (A38, T81)
chk("A38", "7x7 at width 256: 49*256*256", 49 * 256 * 256, 3211264)
chk("A38", "stack: 3*9*256*256", 3 * 9 * 256 * 256, 1769472)
chk("A38", "HW = 64*64", 64 * 64, 4096)
chk("A38", "7x7 MACs = 3211264*4096 (billions)", 3211264 * 4096 / 1e9, 13.2, nd=1, also=(49, 256, 3, 9, 64, 3211264, 1769472))
chk("A38", "stack MACs = 1769472*4096 (billions)", 1769472 * 4096 / 1e9, 7.2, nd=1)
log.append(f"INFO  exact MACs: 7x7 {3211264*4096:,}; stack {1769472*4096:,}")
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "numbers.log"), "w").write("\n".join(log) + "\n")
json.dump({k: [x if not isinstance(x, (tuple, Fraction, bool)) else None for x in v] for k, v in nj.items()}, open(os.path.join(out, "numbers.json"), "w"))
print(f"numbers: {len(log)} lines, mismatches: {len(bad)}")
for b in bad: print("MISMATCH", b)
sys.exit(1 if bad else 0)
