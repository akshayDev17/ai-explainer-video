// Component: chip (a paper plate with a border, for a label that sits over something busy). Extracted because it repeated across scenes.
//   Chip.build(parent, { id, text, left, top, cls? })  -> the element (class t-label unless cls is given; z-index 5 so it paints above script-built things)
// Colours are look tokens only (var(--ground), var(--ink-faint)).
(function () {
  function build(parent, o) {
    const el = document.createElement('div');
    el.id = o.id; el.className = o.cls || 't-label'; el.textContent = o.text;
    el.style.cssText = `position:absolute;z-index:5;white-space:pre;padding:2px 14px;background:var(--ground);border:2px solid var(--ink-faint);left:${o.left}px;top:${o.top}px`;
    parent.appendChild(el);
    return el;
  }
  window.Chip = { build };
})();
