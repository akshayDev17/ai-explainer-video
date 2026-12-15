#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Generates the fixtures for the three pre-render checks (beats, layout, on-screen text).
# Segment m08s3-01 (6 narration lines) and m08s3-02 (6 lines). A fixture is a tiny scene built on the template; each fault differs from
# the clean one by a single named change.
import os, copy
HERE = os.path.dirname(os.path.abspath(__file__))
RT = '../../motionmaxed/runtime'
LOOK = '../../../../../work/look/look.css'
BEATSJS = '../../../../../work/audio/beats.js'
KIT = '../../checks/scene-kit/beats.js'

HEAD = '''<!doctype html><html><head><meta charset="utf-8"><title>%(title)s</title>
<link rel="stylesheet" href="%(rt)s/fonts.css"><link rel="stylesheet" href="%(look)s">
<style>.abs{position:absolute;white-space:pre}</style></head><body><div id="main">
'''
TAIL = '''</div>
<script src="%(rt)s/vendor/gsap.min.js"></script><script src="%(rt)s/motion.js"></script>
<script src="%(beats)s"></script><script src="%(kit)s"></script>
<script>
window.SCENE_BEATS = %(declared)s;
const B = Beats.use(window.SCENE_BEATS, 30);
const M = Motion.film({ fps: 30, duration: B.duration, width: 1920, height: 1080, clock: 'smooth' });
%(js)s
window.__ready = Motion.loaded().then(() => { if (/selftest/.test(location.search)) Motion.selfTest(M, { samples: 16 }); });
</script></body></html>'''

# ------------------------------------------------------------------ segment 1 (6 lines)
def seg1(**k):
    """k: html_extra, js_replace {old:new}, declared (full SCENE_BEATS dict string), kernel_text, stride_text, extra_js, title"""
    cells = ''.join('<div class="cell" style="left:%dpx;top:%dpx;width:40px;height:40px;background:var(--px-%d)"></div>' % (120 + c * 40, 300 + r * 40, (r * 3 + c * 5) % 7 // 2 if (r + c) % 3 else 0) for r in range(12) for c in range(16))
    body = '''<div id="title" class="abs t-statement" style="left:860px;top:140px">ZFNet and VGG</div>
<div id="sub" class="abs t-body" style="left:860px;top:230px">smaller kernels, more depth</div>
<div id="grid" data-grid style="position:absolute;left:0;top:0;width:1920px;height:1080px">%s</div>
<div id="kernel" class="kernel" data-box="kernel" style="left:120px;top:300px;width:440px;height:440px"></div>
<div id="k11" class="abs t-body accent" style="left:860px;top:420px">%s</div>
<div id="stride" class="abs t-body" style="left:860px;top:490px">%s</div>
<div id="weights" class="abs t-body" style="left:860px;top:590px">weights: learned numbers</div>
<div id="jump" class="abs t-body" style="left:860px;top:660px">the kernel jumps</div>
<div id="question" class="abs t-statement" style="left:860px;top:760px">the question</div>
<div id="choice" class="abs t-body" style="left:860px;top:860px">large kernels, or stacks of small ones?</div>
%s''' % (cells, k.get('kernel_text', '11 × 11 kernel'), k.get('stride_text', 'stride 4'), k.get('html_extra', ''))
    beats = k.get('beats', [('title', 0), ('kernel11', 1), ('weights', 2), ('jump', 3), ('question', 4), ('choice', 5)])
    declared = k.get('declared') or '{ segment: "m08s3-01", beats: [%s], allow: %s }' % (', '.join(('{ id: "%s", line: %s }' % b) if not isinstance(b, str) else b for b in beats), k.get('allow', '[]'))
    js = k.get('js') or '''M.enter('#title', { at: B.f('title'), frames: 12, ease: 'softLand', from: { y: 40, opacity: 0 } });
M.enter('#sub', { at: B.f('title', 10), frames: 12, ease: 'softLand', from: { y: 40, opacity: 0 } });
M.enter('#grid', { at: B.f('kernel11'), frames: 10, ease: 'softLand', from: { opacity: 0 } });
M.enter('#kernel', { at: B.f('kernel11', 8), frames: 12, ease: 'softLand', from: { scale: 1.2, opacity: 0 } });
M.enter('#k11', { at: B.f('kernel11', 6), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });
M.enter('#stride', { at: B.f('kernel11', 16), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });
M.enter('#weights', { at: B.f('weights'), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });
M.kf('#kernel', 'x', [[B.f('jump'), 0], [B.f('jump', 14), 160, 'softLand']]);
M.enter('#jump', { at: B.f('jump'), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });
M.enter('#question', { at: B.f('question'), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });
M.enter('#choice', { at: B.f('choice'), frames: 12, ease: 'softLand', from: { y: 30, opacity: 0 } });'''
    for a, b in k.get('js_replace', {}).items():
        assert a in js, a; js = js.replace(a, b)
    return dict(title=k.get('title', 'fixture'), body=body, declared=declared, js=js + '\n' + k.get('extra_js', ''))

# ------------------------------------------------------------------ segment 2 (6 lines)
def seg2(**k):
    body = '''<div id="intro" class="abs t-body" style="left:160px;top:160px">the setting</div>
<div id="stack" class="abs t-statement" style="left:160px;top:260px"><span class="var">m</span> layers in a stack</div>
<div id="k33" class="abs t-body accent" style="left:160px;top:380px">%s kernel</div>
<div id="stride" class="abs t-body" style="left:160px;top:450px">%s</div>
<div id="pad" class="abs t-body" style="left:160px;top:520px">%s</div>
<div id="nopool" class="abs t-body" style="left:160px;top:620px">no pooling</div>
<div id="chan" class="abs t-body" style="left:160px;top:700px"><span class="var">C</span> channels in, <span class="var">C</span> out</div>
<div id="slabs" data-box="stack" class="slab" style="left:1100px;top:300px;width:300px;height:200px"></div>''' % (k.get('kernel_text', '3 × 3'), k.get('stride_text', 'stride 1'), k.get('pad_text', 'padding 1'))
    beats = [('setting', 0), ('stack', 1), ('k33', 2), ('pad', 3), ('nopool', 4), ('chan', 5)]
    declared = '{ segment: "m08s3-02", beats: [%s], allow: %s }' % (', '.join('{ id: "%s", line: %s }' % b for b in beats), k.get('allow', '[]'))
    js = '''M.enter('#intro', { at: B.f('setting'), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#stack', { at: B.f('stack'), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#slabs', { at: B.f('stack', 6), frames: 12, from: { x: 60, opacity: 0 } });
M.enter('#k33', { at: B.f('k33'), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#stride', { at: B.f('k33', 14), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#pad', { at: B.f('pad'), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#nopool', { at: B.f('nopool'), frames: 12, from: { y: 30, opacity: 0 } });
M.enter('#chan', { at: B.f('chan'), frames: 12, from: { y: 30, opacity: 0 } });'''
    return dict(title=k.get('title', 'fixture'), body=body, declared=declared, js=js)

F = {}
F['scene-clean'] = seg1(title='clean scene m08s3-01 (all three checks must pass)')
F['seek-unsafe'] = seg1(title='a scene that is not a pure function of time (Motion.selfTest must fail it)', extra_js="M.tl.call(() => { document.querySelector('#sub').textContent = 'r' + Math.random(); }, null, 1.0);")
# ---- beat faults
F['beat-bare-second'] = seg1(title='beat written as a bare second (must be rejected)',
    declared='{ segment: "m08s3-01", beats: [{ id: "title", line: 0 }, { id: "kernel11", at: 7.1 }, { id: "weights", line: 2 }, { id: "jump", line: 3 }, { id: "question", line: 4 }, { id: "choice", line: 5 }], allow: [] }',
    js='M.enter("#title", { at: B.f("title"), frames: 12, from: { opacity: 0 } });')
F['beat-line-9'] = seg1(title='beat naming line 9 of a 6-line segment (must be rejected)',
    declared='{ segment: "m08s3-01", beats: [{ id: "title", line: 0 }, { id: "kernel11", line: 9 }, { id: "weights", line: 2 }, { id: "jump", line: 3 }, { id: "question", line: 4 }, { id: "choice", line: 5 }], allow: [] }',
    js='M.enter("#title", { at: B.f("title"), frames: 12, from: { opacity: 0 } });')
F['beat-out-of-order'] = seg1(title='beats not in line order (must be rejected)', beats=[('title', 0), ('weights', 2), ('kernel11', 1), ('jump', 3), ('question', 4), ('choice', 5)])
F['beat-uncovered'] = seg1(title='lines 2 to 5 have no beat (must be rejected)', beats=[('title', 0), ('kernel11', 1)],
    js='''M.enter('#title', { at: B.f('title'), frames: 12, from: { opacity: 0 } });
M.enter('#k11', { at: B.f('kernel11'), frames: 12, from: { opacity: 0 } });''')
F['beat-hardcoded-time'] = seg1(title='beat declared by line but the tween uses a bare frame (shift test must catch it)',
    js_replace={"M.enter('#k11', { at: B.f('kernel11', 6)": "B.f('kernel11'); M.enter('#k11', { at: 213"})
F['beat-unused'] = seg1(title='a declared beat is never used by the scene (must be rejected)',
    js_replace={"M.enter('#weights', { at: B.f('weights')": "M.enter('#weights', { at: 300"})
# ---- SUB-BEAT fixtures (added in stage 7b, group D3): "word N of line i" declared instead of hand-typed frame offsets
def _decl(extra):   # the clean declaration of segment 1 plus sub-beats on line 1 (listed in line order, so after kernel11)
    base = ['{ id: "title", line: 0 }', '{ id: "kernel11", line: 1 }'] + extra + ['{ id: "weights", line: 2 }', '{ id: "jump", line: 3 }', '{ id: "question", line: 4 }', '{ id: "choice", line: 5 }']
    return '{ segment: "m08s3-01", beats: [%s], allow: [] }' % ', '.join(base)
_WORD_USE = {"M.enter('#k11', { at: B.f('kernel11', 6)": "M.enter('#k11', { at: B.f('eleven', 2)"}
F['beat-word-ok'] = seg1(title='sub-beat: word 5 of line 1, used by the scene (must pass)', declared=_decl(['{ id: "eleven", line: 1, word: 5 }']), js_replace=_WORD_USE)
F['beat-word-out-of-range'] = seg1(title='sub-beat names word 40 of a line that has 20 words (must be rejected)', declared=_decl(['{ id: "eleven", line: 1, word: 40 }']), js_replace=_WORD_USE)
F['beat-word-negative'] = seg1(title='sub-beat names word -1 (must be rejected)', declared=_decl(['{ id: "eleven", line: 1, word: -1 }']), js_replace=_WORD_USE)
F['beat-word-untimed'] = seg1(title='sub-beat names word 7 of line 1, which the aligner could not time (must be rejected)', declared=_decl(['{ id: "eleven", line: 1, word: 7 }']), js_replace=_WORD_USE)
F['beat-word-out-of-order'] = seg1(title='two sub-beats of one line declared in reverse word order (must be rejected)', declared=_decl(['{ id: "late", line: 1, word: 12 }', '{ id: "eleven", line: 1, word: 5 }']),
    js_replace=_WORD_USE, extra_js="M.enter('#stride', { at: B.f('late', 0), frames: 12, from: { opacity: 0 } });")
# ---- layout faults
F['layout-overlap'] = seg1(title='two labels overlap (must fail)', html_extra='<div id="clash" class="abs t-body" style="left:900px;top:430px">stride 4 pixels per step</div>',
    extra_js="M.enter('#clash', { at: B.f('kernel11', 16), frames: 12, from: { opacity: 0 } });")
F['layout-offframe'] = seg1(title='text runs off the frame (must fail)', html_extra='<div id="runoff" class="abs t-body" style="left:1560px;top:960px">this label does not fit on the frame</div>',
    extra_js="M.enter('#runoff', { at: B.f('choice'), frames: 12, from: { opacity: 0 } });")
F['layout-small'] = seg1(title='text smaller than 28 px (must fail)', html_extra='<div id="tiny" class="abs" style="left:860px;top:960px;font-size:20px;line-height:26px;color:var(--ink-soft)">pixels per jump</div>',
    extra_js="M.enter('#tiny', { at: B.f('jump'), frames: 12, from: { opacity: 0 } });")
F['layout-clipped'] = seg1(title='text clipped by its container (must fail)', html_extra='<div id="box" style="position:absolute;left:860px;top:960px;width:200px;height:40px;overflow:hidden"><div id="long" class="abs t-body" style="left:0;top:0">weights are learned numbers</div></div>',
    extra_js="M.enter('#box', { at: B.f('weights'), frames: 12, from: { opacity: 0 } });")
# ---- OCCLUSION fixtures (added in stage 7b, group D3): the segment-1 draft-1 defect. The label is static markup; the "image" is built in script and so is
# appended later in the DOM, and paints over it. All other checks passed that draft; the occlusion test must fail it and pass the z-index fix.
_OCC_JS = "const ph = document.createElement('div'); ph.id = 'photo'; ph.style.cssText = 'position:absolute;left:1360px;top:500px;width:360px;height:120px;background:var(--px-1)'; document.getElementById('main').appendChild(ph);\nM.enter('#photo', { at: B.f('weights'), frames: 10, ease: 'softLand', from: { opacity: 0 } });\nM.enter('#lab', { at: B.f('weights'), frames: 12, ease: 'softLand', from: { opacity: 0 } });"
F['layout-occluded'] = seg1(title='a label painted under an image built later in script (segment 1 draft 1 defect; must fail)',
    html_extra='<div id="lab" class="abs t-body" style="left:1400px;top:540px">weights</div>', extra_js=_OCC_JS)
F['layout-occluded-fixed'] = seg1(title='the same with z-index on the label (must pass)',
    html_extra='<div id="lab" class="abs t-body" style="left:1400px;top:540px;z-index:5">weights</div>', extra_js=_OCC_JS)
# ---- text faults (all use the clean layout)
F['text-wrong-number'] = seg1(title='11 x 12 instead of 11 x 11 (must fail)', kernel_text='11 × 12 kernel')
F['text-wrong-stride'] = seg1(title='stride 5 instead of stride 4 (must fail)', stride_text='stride 5')
F['text-unlisted-number'] = seg1(title='a derived number that is not narrated and not allow-listed (must fail)', html_extra='<div id="area" class="abs t-body" style="left:860px;top:960px">121 pixels under the kernel</div>',
    extra_js="M.enter('#area', { at: B.f('kernel11', 20), frames: 12, from: { opacity: 0 } });")
F['text-allow-ok'] = seg1(title='3 x 3 shown but allow-listed with a source row that contains 3 (must pass)', kernel_text='3 × 3 kernel',
    allow='[{ text: "3 × 3", line: 1, source: "T03", why: "the stack\'s kernel size, defined in the next segment" }]')
F['text-allow-bad-source'] = seg1(title='allow-list names A18 for 8, which is not among A18\'s numbers (must fail)', kernel_text='8 kernel',
    allow='[{ text: "8", line: 1, source: "A18", why: "invented" }]')
F['text-allow-no-source'] = seg1(title='allow-list entry with no source (must fail)', kernel_text='3 × 3 kernel',
    allow='[{ text: "3 × 3", line: 1 }]')
F['text-derived-ok'] = seg1(title='a derived number allow-listed against numbers.json A20 (must pass)', html_extra='<div id="area" class="abs t-body" style="left:860px;top:960px">36,864 weights</div>',
    extra_js="M.enter('#area', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });",
    allow='[{ text: "36,864", line: 2, source: "A20", why: "9 x 64 x 64, recomputed in numbers.log" }]')
F['text-derived-wrong-digit'] = seg1(title='the same derived number with two digits swapped, 36,684 (must fail)', html_extra='<div id="area" class="abs t-body" style="left:860px;top:960px">36,684 weights</div>',
    extra_js="M.enter('#area', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });",
    allow='[{ text: "36,684", line: 2, source: "A20", why: "9 x 64 x 64, recomputed in numbers.log" }]')
F['text-formula-unlisted'] = seg1(title='a formula on screen that is not allow-listed (must fail)', html_extra='<div id="eqn" data-eq class="abs eq" style="left:860px;top:960px">R = 1 + 2<span class="var">m</span></div>',
    extra_js="M.enter('#eqn', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });")
F['text-formula-listed'] = seg1(title='the same formula, allow-listed against numbers.json A17 (must pass)', html_extra='<div id="eqn" data-eq class="abs eq" style="left:860px;top:960px">R = 1 + 2<span class="var">m</span></div>',
    extra_js="M.enter('#eqn', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });",
    allow='[{ text: "R = 1 + 2m", line: 2, source: "A17", why: "receptive field after m layers" }]')
F['text-seg2-clean'] = seg2(title='seg 2 spoken forms: three by three, one, one (must pass)')
F['text-seg2-wrong'] = seg2(title='seg 2 with 3 x 5 (must fail)', kernel_text='3 × 5')

for name, f in F.items():
    os.makedirs(os.path.join(HERE, name), exist_ok=True)
    html = (HEAD % dict(title=f['title'], rt=RT, look=LOOK)) + f['body'] + (TAIL % dict(rt=RT, beats=BEATSJS, kit=KIT, declared=f['declared'], js=f['js']))
    open(os.path.join(HERE, name, 'index.html'), 'w').write(html)
print('wrote %d fixtures' % len(F))
