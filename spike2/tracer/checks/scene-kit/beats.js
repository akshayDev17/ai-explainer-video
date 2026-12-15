// PROTOTYPE - throwaway (spike/tracer-1). Scene-side beat helper: turns a declared beat (a narration LINE index) into a time or a frame.
//
//   window.SCENE_BEATS = { segment: 'm08s3-01', beats: [ { id: 'kernel', line: 1 }, { id: 'range', lines: [2, 3] } ], allow: [...] };
//   const B = Beats.use(window.SCENE_BEATS, 30);          // reads window.BEATS_INPUT (generated from the audio stage; never hand-typed)
//   B.f('kernel')        -> frame of the start of line 1 (scene time: lead included)
//   B.f('kernel', 6)     -> 6 frames after that line starts (an offset is relative to a line, never a bare second)
//   B.t('kernel')        -> seconds;   B.end('range') -> seconds at the end of the last line of the range
//   B.duration           -> the segment window length in seconds (use it for Motion.film({ duration }))
// A beat that is not declared, a line that does not exist or a bare number all throw, so the scene fails at load, not at render.
// Every id asked for is recorded in window.__beatsUsed so the beat check can tell a declared beat from a used one.
(function () {
  function use(declared, fps) {
    fps = fps || 30;
    if (!declared || !Array.isArray(declared.beats)) throw new Error('Beats.use: window.SCENE_BEATS must be { segment, beats: [...] }');
    const input = window.BEATS_INPUT;
    if (!input || !Array.isArray(input.segments)) throw new Error('Beats.use: window.BEATS_INPUT is missing (load beats.js from the audio stage)');
    const seg = input.segments.find((s) => s.key === declared.segment);
    if (!seg) throw new Error('Beats.use: segment "' + declared.segment + '" is not in BEATS_INPUT');
    const byId = new Map();
    for (const b of declared.beats) {
      if (!b || !b.id) throw new Error('Beats.use: a beat has no id');
      if ('at' in b && !('line' in b) && !('lines' in b)) throw new Error('Beats.use: beat "' + b.id + '" is a bare second (at:); declare a narration line instead');
      const r = Array.isArray(b.lines) ? b.lines : (Number.isInteger(b.line) ? [b.line, b.line] : null);
      if (!r || !r.every(Number.isInteger) || r[0] < 0 || r[1] >= seg.lines.length || r[1] < r[0])
        throw new Error('Beats.use: beat "' + b.id + '" names lines ' + JSON.stringify(b.lines || b.line) + ' but segment ' + seg.key + ' has lines 0..' + (seg.lines.length - 1));
      byId.set(b.id, r);
    }
    window.__beatsUsed = window.__beatsUsed || [];
    const get = (id) => { const r = byId.get(id); if (!r) throw new Error('Beats: beat "' + id + '" is not declared in SCENE_BEATS'); if (!window.__beatsUsed.includes(id)) window.__beatsUsed.push(id); return r; };
    return {
      key: seg.key, duration: seg.windowDur, fps, lines: seg.lines,
      t: (id) => seg.lines[get(id)[0]].start,
      end: (id) => seg.lines[get(id)[1]].end,
      f: (id, offsetFrames) => Math.round(seg.lines[get(id)[0]].start * fps) + (offsetFrames || 0),
      fEnd: (id, offsetFrames) => Math.round(seg.lines[get(id)[1]].end * fps) + (offsetFrames || 0),
    };
  }
  window.Beats = { use };
})();
