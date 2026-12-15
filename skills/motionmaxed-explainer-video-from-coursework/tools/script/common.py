"""Shared helpers of the script tools: the work folder, the section settings, rows modules.

A run's work folder is `<work>/script/` (the narration and its checks) and `<work>/audio/` (what is voiced).
The settings of the section being narrated live in `<work>/script/section.json`; every tool also accepts the
same values as flags, and a flag wins over the file.
"""
import importlib.util
import json
import os
import re
import sys

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
SKILL_ROOT = os.path.dirname(os.path.dirname(TOOLS_DIR))

SECTION_DEFAULTS = {
    "source": None,        # the course README the section comes from (path; relative paths are read from the work folder)
    "lines": None,         # "LO-HI": the section's first and last source line, 1-based and inclusive
    "key_prefix": "seg",   # segment keys are <key_prefix>-NN
    "cap": 130,            # words per segment; longer paragraphs are split at sentence ends, never trimmed (D14)
    "wpm": 155,            # measured narration pace used for estimates (D40)
    "title": "Untitled section",
    "video_index": 1,
    "form": "concept",
    "style": "A calm, methodical teacher; steady and warm; slow down on formulas and numbers",
    "source_label": "the source",   # how script.json's 'visual' field names the source
    "covers": [],
    "visual_exclude_rows": [],      # trace rows whose line range is too wide to say where a segment's picture comes from
}


def add_work_arg(parser):
    parser.add_argument("--work", default=os.getcwd(), help="the run's work folder (default: the current directory)")


def script_dir(work):
    return os.path.join(os.path.abspath(work), "script")


def audio_dir(work):
    return os.path.join(os.path.abspath(work), "audio")


def load_section(work, **overrides):
    """Section settings: defaults, then `<work>/script/section.json`, then the non-None overrides."""
    cfg = dict(SECTION_DEFAULTS)
    path = os.path.join(script_dir(work), "section.json")
    if os.path.exists(path):
        cfg.update(json.load(open(path, encoding="utf-8")))
    cfg.update({k: v for k, v in overrides.items() if v is not None})
    if cfg["source"] and not os.path.isabs(cfg["source"]):
        cfg["source"] = os.path.normpath(os.path.join(os.path.abspath(work), cfg["source"]))
    return cfg


def parse_lines(spec):
    """'60-128' -> (60, 128)."""
    m = re.fullmatch(r"\s*(\d+)\s*-\s*(\d+)\s*", str(spec or ""))
    if not m:
        raise SystemExit(f"error: --lines must look like 60-128, got {spec!r}")
    lo, hi = int(m.group(1)), int(m.group(2))
    if lo > hi:
        raise SystemExit(f"error: --lines {spec}: first line is after the last")
    return lo, hi


def require(cfg, *keys):
    missing = [k for k in keys if not cfg.get(k)]
    if missing:
        raise SystemExit("error: missing " + ", ".join(missing) + " (set it in <work>/script/section.json or pass the flag)")


def load_rows(path, name):
    """Import a rows module (trace_rows.py, ledger_rows.py) from a path, so the file lives in the work folder."""
    if not os.path.exists(path):
        raise SystemExit(f"error: {path} not found (the script-writing agent supplies it; see references/script-guide.md)")
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_json(path, doc, **kw):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, **kw)


def segments_of(doc):
    """A segments list from either segments.json (a list) or a script.json (a dict with 'segments')."""
    return doc["segments"] if isinstance(doc, dict) else doc


def sentences_of_text(text):
    """The narration's sentences, split the way the aligner and the beats split lines: at . ? ! followed by space."""
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]


def flag_exit(flags):
    """Print each flag and return the exit code the check should use."""
    for f in flags:
        print("FLAG", f)
    return 1 if flags else 0
