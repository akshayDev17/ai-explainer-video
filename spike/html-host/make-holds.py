# PROTOTYPE - throwaway. Copy of s0 with slow creep drifts replaced by holds (keeps camera moves that explain something).
import re,sys
p='s0-holds/index.html'; L=open(p).read().split('\n'); out=[]; n=0
POSE=re.compile(r"ctr\((?:\{[^}]*\}|\w+), [0-9.]+\)")
prev=None
for ln in L:
    m=POSE.search(ln)
    if "M.camera(" in ln and "[[" not in ln: prev=None
    if m and re.match(r"\s*\[.*ctr\(", ln):
        if "'cruise'" in ln and prev:            # linear creep key -> hold the previous pose
            ln=ln.replace(m.group(0),prev); n+=1
        else: prev=m.group(0)
    out.append(ln)
s='\n'.join(out)
# single-line / special creeps
s=s.replace("[f(7, .35), ctr({ x: 960, y: 520 }, 1.14), 'softInOut'], [f(7, 1.0), ctr({ x: 960, y: 500 }, 1.2), 'softInOut']","[f(7, .35), ctr({ x: 960, y: 520 }, 1.0), 'softInOut'], [f(7, 1.0), ctr({ x: 960, y: 520 }, 1.0), 'softInOut']")
s=s.replace("[f(8, 1.0), ctr(MID, 1.08), 'softInOut']","[f(8, 1.0), ctr(MID, 1.0), 'softInOut']")
s=s.replace("[LAST, ctr({ x: 960, y: 560 }, 1.05), 'softInOut']","[LAST, ctr(MID, 1.0), 'softInOut']")
s=s.replace("M.drift('#tileRow', { prop: 'y', from: 0, to: -10, start: f(6, .70), end: f(6, 1.0) });","/* creep drift removed (PROTOTYPE) */")
s=s.replace("<title>","<title>PROTOTYPE-holds ",1)
s=s.replace("[f(2, .45), ctr({ x: 900, y: 600 }, 1.1), 'softInOut'],","[f(2, .45), ctr(MID, 1.0), 'softInOut'],")
s=s.replace("[f(2, 1.0), ctr({ x: 1000, y: 620 }, 1.18), 'softInOut']","[f(2, 1.0), ctr(MID, 1.0), 'softInOut']")
s=s.replace("[f(6, 1.0), ctr({ x: 1920 + 1000, y: 560 }, 1.1), 'softInOut']","[f(6, 1.0), ctr({ x: 1920 + 970, y: 540 }, 1.0), 'softInOut']")
open(p,'w').write(s); print('cruise keys held:',n)
