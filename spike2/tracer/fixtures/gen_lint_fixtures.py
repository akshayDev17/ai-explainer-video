#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Generates the lint fixtures (gate G5) used to prove the retune.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
RT = '../../motionmaxed/runtime'
HEAD = '''<!doctype html><html><head><meta charset="utf-8"><title>%s</title>
<link rel="stylesheet" href="%s/fonts.css">
<style>
:root{--ground:#F7F5F0;--ink:#1B1F27;--ink-soft:#4B5563;--accent:#C2410C;--grid:#C9CED6;}
*{box-sizing:border-box}html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#fff}
#main{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:hidden;background:var(--ground);color:var(--ink);font-family:Inter,system-ui,sans-serif}
.abs{position:absolute;white-space:pre}
.lab{position:absolute;font-size:28px;line-height:32px;color:var(--ink-soft);width:60px;text-align:center}
.cell{position:absolute;width:64px;height:64px;border:1px solid var(--grid)}
</style></head><body><div id="main">'''
TAIL = '''</div>
<script src="%s/vendor/gsap.min.js"></script><script src="%s/motion.js"></script>
<script>
const M = Motion.film({ fps: 30, duration: 6, width: 1920, height: 1080, clock: 'smooth' });
M.enter('#title', { at: 6, frames: 12, from: { y: 30 } });
window.__ready = Motion.loaded();
</script></body></html>'''
def page(title, body):
    return HEAD % (title, RT) + body + TAIL % (RT, RT)

def grid(attr):
    # a 14 x 11 pixel grid whose edge column and row print the coordinates; it starts close to the frame corner on purpose
    cells=[]; X0, Y0, S = 110, 96, 64
    for r in range(11):
        for c in range(14):
            cells.append('<div class="cell" style="left:%dpx;top:%dpx;background:%s"></div>' % (X0+c*S, Y0+r*S, '#E4E8EE' if (r*3+c*5)%7<3 else 'transparent'))
    labs=[]
    for c in range(14):
        labs.append('<div class="lab" style="left:%dpx;top:%dpx">%d</div>' % (X0+c*S+2, Y0-38, c))
    for r in range(11):
        labs.append('<div class="lab" style="left:%dpx;top:%dpx">%d</div>' % (X0-66, Y0+r*S+16, r))
        labs.append('<div class="lab" style="left:%dpx;top:%dpx">%d</div>' % (X0+14*S+6, Y0+r*S+16, r*2))
    eq = '<div %s class="abs" style="left:1100px;top:380px;font-size:64px;line-height:80px">y = w x + b</div>' % ('data-eq' if attr else '')
    frac = '<div %s class="abs" style="left:1100px;top:520px;font-size:44px;line-height:56px">3 / 4 of the cells are dark</div>' % ('data-eq' if attr else '')
    return ('<div id="title" class="abs" style="left:1240px;top:240px;font-size:56px;line-height:70px">The grid is the picture</div>'
            '<div %s id="g">' % ('data-grid' if attr else '') + ''.join(cells) + ''.join(labs) + '</div>' + eq + frac)

fixtures = {
 'lint-grid-pass': page('lint grid with data-grid (must pass)', grid(True)),
 'lint-grid-noattr': page('lint same grid without the attribute (must be flagged)', grid(False)),
 'lint-stray-corner': page('lint stray corner label (must be flagged)',
   '<div id="title" class="abs" style="left:560px;top:400px;font-size:72px;line-height:90px">Slide the kernel across</div>'
   '<div class="abs" style="left:1790px;top:40px;font-size:28px;line-height:32px;color:#4B5563">17</div>'),
 'lint-stray-in-grid': page('lint stray label wearing data-grid (exemption must be refused)',
   '<div id="title" class="abs" style="left:560px;top:400px;font-size:72px;line-height:90px">Slide the kernel across</div>'
   '<div data-grid class="abs" style="left:1790px;top:40px;font-size:28px;line-height:32px;color:#4B5563">17</div>'),
 'lint-stray-in-ui': page('lint stray label wearing data-ui (exemption must be refused)',
   '<div id="title" class="abs" style="left:560px;top:400px;font-size:72px;line-height:90px">Slide the kernel across</div>'
   '<div data-ui class="abs" style="left:1790px;top:40px;font-size:28px;line-height:32px;color:#4B5563">17</div>'),
 'lint-clean': page('lint clean scene (must pass)',
   '<div id="title" class="abs" style="left:560px;top:400px;font-size:72px;line-height:90px">Slide the kernel across</div>'
   '<div class="abs" style="left:560px;top:560px;font-size:44px;line-height:56px;color:#4B5563">one step at a time, three numbers a step</div>'),
}
for name, html in fixtures.items():
    os.makedirs(os.path.join(HERE, name), exist_ok=True)
    open(os.path.join(HERE, name, 'index.html'), 'w').write(html)
print('wrote', ', '.join(fixtures))
