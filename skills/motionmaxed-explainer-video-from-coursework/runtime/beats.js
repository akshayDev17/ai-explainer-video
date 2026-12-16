// Scene-side beat helper: turns a declared beat (a narration LINE index) into a time or a frame.
//
//   window.SCENE_BEATS = { segment: 'm08s3-01', beats: [ { id: 'kernel', line: 1 }, { id: 'range', lines: [2, 3] } ], allow: [...] };
//   const B = Beats.use(window.SCENE_BEATS, 30);          // reads window.BEATS_INPUT (generated from the audio stage; never hand-typed)
//   B.f('kernel')        -> frame of the start of line 1 (scene time: lead included)
//   B.f('kernel', 6)     -> 6 frames after that line starts (an offset is relative to a line, never a bare second)
//   B.t('kernel')        -> seconds;   B.end('range') -> seconds at the end of the last line of the range
//   B.duration           -> the segment window length in seconds (use it for Motion.film({ duration }))
//   SUB-BEATS: a beat may name a WORD of its line instead of the line start:
//     { id: 'eleven', line: 1, word: 5 }     // word 5 (0-based, script words of that line) of line 1; its time is that word's start in BEATS_INPUT
//     B.f('eleven', 4) -> 4 frames after the word starts;   B.t('eleven') seconds;   B.end / B.fEnd of a word beat = the end of that word
//   The word list of each line is in beats-input.json (lines[i].words: n, w, start, end, scene time). A word index outside 0..(words-1) of the line, a word the
//   aligner could not time (start null), or word with lines:[..] all throw at load. Sub-beats of one line must be declared in word order (beat-check B8).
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
    const byId = new Map(), words = new Map(), estimated = new Set();
    for (const b of declared.beats) {
      if (!b || !b.id) throw new Error('Beats.use: a beat has no id');
      if (b.est && !('word' in b)) throw new Error('Beats.use: beat "' + b.id + '" is est: true but has no word: only a sub-beat on an untimed word can be estimated');
      if ('at' in b && !('line' in b) && !('lines' in b)) throw new Error('Beats.use: beat "' + b.id + '" is a bare second (at:); declare a narration line instead');
      const r = Array.isArray(b.lines) ? b.lines : (Number.isInteger(b.line) ? [b.line, b.line] : null);
      if (!r || !r.every(Number.isInteger) || r[0] < 0 || r[1] >= seg.lines.length || r[1] < r[0])
        throw new Error('Beats.use: beat "' + b.id + '" names lines ' + JSON.stringify(b.lines || b.line) + ' but segment ' + seg.key + ' has lines 0..' + (seg.lines.length - 1));
      if ('word' in b) {   // sub-beat inside a line: "word N of line i"
        if (!Number.isInteger(b.line) || Array.isArray(b.lines)) throw new Error('Beats.use: beat "' + b.id + '" has word: but not a single line: (a sub-beat belongs to one line)');
        const ws = seg.lines[b.line].words;
        if (!Array.isArray(ws)) throw new Error('Beats.use: beats-input.json has no word times for line ' + b.line + ' (rebuild it with tools/script/make_beats_input.py)');
        if (!Number.isInteger(b.word) || b.word < 0 || b.word >= ws.length)
          throw new Error('Beats.use: beat "' + b.id + '" names word ' + b.word + ' of line ' + b.line + ' but that line has words 0..' + (ws.length - 1));
        const w = ws[b.word];
        if (w.start == null) {
          if (!b.est) throw new Error('Beats.use: word ' + b.word + ' ("' + w.w + '") of line ' + b.line + ' has no aligned time (the aligner did not match it)' + (w.startEst != null ? '; its ESTIMATED start is ' + w.startEst + ' s: declare the sub-beat with est: true and read it with B.fEst / B.tEst, or use a neighbouring timed word' : '; use a neighbouring word'));
          if (w.startEst == null) throw new Error('Beats.use: beat "' + b.id + '" is est: true but word ' + b.word + ' of line ' + b.line + ' has no startEst (rebuild beats-input.json with tools/script/make_beats_input.py)');
          estimated.add(b.id);
        } else if (b.est) throw new Error('Beats.use: beat "' + b.id + '" is est: true but word ' + b.word + ' ("' + w.w + '") of line ' + b.line + ' HAS an aligned time: remove est: true and use B.f / B.t');
        words.set(b.id, w);
      }
      byId.set(b.id, r);
    }
    window.__beatsUsed = window.__beatsUsed || [];
    const get = (id) => { const r = byId.get(id); if (!r) throw new Error('Beats: beat "' + id + '" is not declared in SCENE_BEATS'); if (!window.__beatsUsed.includes(id)) window.__beatsUsed.push(id); return r; };
    window.__beatsEstimated = window.__beatsEstimated || [];
    const plain = (id) => { if (estimated.has(id)) throw new Error('Beats: beat "' + id + '" is an ESTIMATED sub-beat (its word has no aligned time): read it with B.fEst / B.tEst, not B.f / B.t / B.end / B.fEnd'); return get(id); };
    const est = (id) => { if (!estimated.has(id)) { get(id); throw new Error('Beats: beat "' + id + '" is not an estimated sub-beat: use B.f / B.t (or declare it est: true if its word is untimed)'); } const r = get(id); if (!window.__beatsEstimated.includes(id)) window.__beatsEstimated.push(id); return words.get(id); };
    return {
      key: seg.key, duration: seg.windowDur, fps, lines: seg.lines,
      t: (id) => { const r = plain(id), w = words.get(id); return w ? w.start : seg.lines[r[0]].start; },
      end: (id) => { const r = plain(id), w = words.get(id); return w ? w.end : seg.lines[r[1]].end; },
      f: (id, offsetFrames) => { const r = plain(id), w = words.get(id); return Math.round((w ? w.start : seg.lines[r[0]].start) * fps) + (offsetFrames || 0); },
      fEnd: (id, offsetFrames) => { const r = plain(id), w = words.get(id); return Math.round((w ? w.end : seg.lines[r[1]].end) * fps) + (offsetFrames || 0); },
      tEst: (id) => est(id).startEst,                                   // seconds: the ESTIMATED start of an est: true sub-beat
      fEst: (id, offsetFrames) => Math.round(est(id).startEst * fps) + (offsetFrames || 0),
    };
  }
  window.Beats = { use };
})();
