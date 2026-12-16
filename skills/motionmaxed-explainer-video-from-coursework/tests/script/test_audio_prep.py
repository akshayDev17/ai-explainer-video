"""Script.json slices, duration estimates, beats-input repair and validation, and the assemble preparation, on the fixture and a fake aligner.

The audio and alignment stages themselves call an API and are not run here: make_fake_audio() writes what build-audio.mjs and align.mjs
would write for the fixture's segments, so everything after them runs offline.
"""
import json
import os
import shutil
import subprocess
import unittest

import helpers as h


class AudioCase(unittest.TestCase):
    def setUp(self):
        self.work = h.new_work()
        self.addCleanup(shutil.rmtree, self.work, True)
        self.sd, self.ad = os.path.join(self.work, "script"), os.path.join(self.work, "audio")
        h.recompute(self.work)
        for args in (("script_tools.py", "build"), ("script_tools.py", "split"), ("make_ledgers.py",)):
            self.assertEqual(h.tool(*args, work=self.work)[0], 0)

    def script_slice(self, spec="1-3"):
        rc, out = h.tool("make_script_json.py", "--segments", spec, work=self.work)
        self.assertEqual(rc, 0, out)
        return json.load(open(os.path.join(self.ad, "script.json")))


class ScriptJson(AudioCase):
    def test_first_n_segments_slice(self):
        doc = self.script_slice("1-3")
        self.assertEqual([s["key"] for s in doc["segments"]], ["t1-01", "t1-02", "t1-03"])
        full = json.load(open(os.path.join(self.sd, "segments", "segments.json")))
        self.assertEqual([s["text"] for s in doc["segments"]], [m["text"] for m in full[:3]])
        self.assertEqual(doc["title"], "Test section: why stacks of small kernels")
        self.assertEqual(doc["videoIndex"], 1)
        self.assertEqual(doc["segments"][0]["visual"], "source lines 5-7 of the fixture source")
        self.assertEqual(doc["planTargetMinutes"], round(sum(m["words"] for m in full) / 155, 1))   # the whole section, not the slice

    def test_list_and_bad_specs(self):
        self.assertEqual([s["key"] for s in self.script_slice("1,4-5")["segments"]], ["t1-01", "t1-04", "t1-05"])
        self.assertEqual(h.tool("make_script_json.py", "--segments", "1-9", work=self.work)[0], 1)
        self.assertEqual(h.tool("make_script_json.py", "--segments", "x", work=self.work)[0], 1)

    def test_connective_segment_has_no_source_lines(self):
        h.edit(os.path.join(self.sd, "narration.tpl.txt"), "{T7}", "{C}")
        h.tool("script_tools.py", "build", work=self.work)
        h.tool("script_tools.py", "split", work=self.work)
        doc = self.script_slice("5")
        self.assertEqual(doc["segments"][0]["visual"], "no source lines (connective)")


class Estimates(AudioCase):
    def test_lines_tile_and_windows_follow_build_audio(self):
        self.script_slice("1-3")
        rc, out = h.tool("estimate-durations.py", "--wpm", "120", work=self.work)
        self.assertEqual(rc, 0, out)
        doc = json.load(open(os.path.join(self.ad, "estimates.json")))
        self.assertTrue(doc["estimated"])
        s0, s1 = doc["segments"][0], doc["segments"][1]
        self.assertAlmostEqual(s0["speechDur"], s0["scriptWords"] * 0.5, places=2)       # 120 wpm = 0.5 s a word
        self.assertAlmostEqual(s0["lines"][-1]["end"], s0["lead"] + s0["speechDur"], places=2)
        self.assertAlmostEqual(s1["t0"], s0["t1"], places=3)                              # windows tile
        self.assertAlmostEqual(doc["segments"][-1]["t1"], doc["total"], places=3)
        self.assertEqual(s0["lines"][0]["wordFrom"], 0)

    def test_works_before_any_audio_from_the_split_segments(self):
        rc, out = h.tool("estimate-durations.py", "--segments", "1-2", work=self.work)      # no audio/script.json yet
        self.assertEqual(rc, 0, out)
        self.assertEqual(len(json.load(open(os.path.join(self.ad, "estimates.json")))["segments"]), 2)

    def test_calibrate_from_a_built_timeline(self):
        self.script_slice("1-3")
        h.make_fake_audio(self.work)
        rc, out = h.tool("estimate-durations.py", "--calibrate", os.path.join(self.ad, "timeline.json"), "--out", os.path.join(self.ad, "est.json"), work=self.work)
        self.assertEqual(rc, 0, out)
        est = json.load(open(os.path.join(self.ad, "est.json")))
        tl = json.load(open(os.path.join(self.ad, "timeline.json")))
        self.assertAlmostEqual(est["segments"][-1]["t1"], tl["windows"]["t1-03"]["end"], delta=0.01)


class BeatsInput(AudioCase):
    def setUp(self):
        super().setUp()
        self.script = self.script_slice("1-3")
        h.make_fake_audio(self.work)

    def run_beats(self, *extra):
        return h.tool("make_beats_input.py", *extra, work=self.work)

    def test_builds_validates_and_repairs_line_ends(self):
        rc, out = self.run_beats()
        self.assertEqual(rc, 0, out)
        self.assertIn("VALIDATION PASS", out)
        doc = json.load(open(os.path.join(self.ad, "beats-input.json")))
        self.assertEqual((doc["lead"], doc["gap"], doc["tail"]), (0.6, 0.75, 1.6))
        s0 = doc["segments"][0]
        line0 = s0["lines"][0]
        self.assertGreater(line0["wavEnd"], line0["toolEnd"])                 # the aligner's end was too early; the unmatched words are inside the line now
        self.assertEqual(line0["end"], round(line0["wavEnd"] + 0.6, 3))
        nulls = [w for w in line0["words"] if w["start"] is None]
        self.assertEqual(len(nulls), 2)
        self.assertEqual(s0["alignedWords"], s0["scriptWords"] - 2)
        self.assertEqual(doc["segments"][0]["t0"], 0)
        for a, b in zip(doc["segments"], doc["segments"][1:]):
            self.assertEqual(a["t1"], b["t0"])
        for name in ("beats.js", "line-word-table.md"):
            self.assertTrue(os.path.exists(os.path.join(self.ad, name)), name)
        self.assertTrue(h.read(os.path.join(self.ad, "beats.js")).startswith("// Generated by make_beats_input.py"))

    def test_word_table_marks_interpolated_words(self):
        self.run_beats()
        table = h.read(os.path.join(self.ad, "line-word-table.md"))
        self.assertRegex(table, r"\d+ \S+@~\d+\.\d\d")
        self.assertIn("## t1-01  window 0 to", table)

    def test_line_count_other_than_sentence_count_fails_validation(self):
        self.run_beats()
        doc = json.load(open(os.path.join(self.ad, "beats-input.json")))
        doc["segments"][1]["lines"].pop()
        json.dump(doc, open(os.path.join(self.ad, "beats-input.json"), "w"))
        rc, out = self.run_beats("--validate-only")
        self.assertEqual(rc, 1)
        self.assertIn("2 lines for 3 sentences", out)

    def test_windows_that_do_not_tile_fail_validation(self):
        self.run_beats()
        doc = json.load(open(os.path.join(self.ad, "beats-input.json")))
        doc["segments"][1]["t0"] += 0.5
        json.dump(doc, open(os.path.join(self.ad, "beats-input.json"), "w"))
        rc, out = self.run_beats("--validate-only")
        self.assertEqual(rc, 1)
        self.assertIn("windows do not tile at t1-02", out)

    def test_non_monotone_lines_fail_validation(self):
        self.run_beats()
        doc = json.load(open(os.path.join(self.ad, "beats-input.json")))
        ln = doc["segments"][0]["lines"]
        ln[1]["start"] = ln[0]["start"] - 0.1
        json.dump(doc, open(os.path.join(self.ad, "beats-input.json"), "w"))
        rc, out = self.run_beats("--validate-only")
        self.assertEqual(rc, 1)
        self.assertIn("before the previous line ends", out)

    def test_low_coverage_fails_and_missing_inputs_are_named(self):
        words = os.path.join(self.ad, "narration", "t1-02.words.json")
        doc = json.load(open(words))
        for w in doc["words"][:-3]:
            w["si"] = -1
        json.dump(doc, open(words, "w"))
        lines = json.load(open(os.path.join(self.ad, "lines.json")))
        lines["segments"]["t1-02"]["matched"] = 3
        json.dump(lines, open(os.path.join(self.ad, "lines.json"), "w"))
        rc, out = self.run_beats("--min-coverage", "0.5")
        self.assertEqual(rc, 1)
        self.assertIn("t1-02: coverage", out)
        os.remove(os.path.join(self.ad, "lines.json"))
        rc, out = self.run_beats()
        self.assertEqual(rc, 1)
        self.assertIn("lines.json not found", out)


class SpokenNumbers(unittest.TestCase):
    """The transcriber writes spoken decimals and percentages as digits; make_beats_input.py must count them as covered and give every untimed word an estimate."""
    TEXT = ("Its error went from twenty-seven point eight eight to twenty-five point zero three percent, a drop of twenty-seven point eight eight minus twenty-five point zero three. "
            "At thirty-four layers the twin wins.")
    # transcript as the aligner reports it: matched words carry si, the digits are one unmatched token each
    WORDS = [("Its", 0, 0.0, 0.3), ("error", 1, 0.3, 0.8), ("went", 2, 0.8, 1.1), ("from", 3, 1.1, 1.3), ("27.88", -1, 1.3, 3.2), ("to", 8, 3.5, 3.9), ("25.03%,", -1, 3.9, 5.8),
             ("a", 14, 6.6, 6.7), ("drop", 15, 6.7, 7.1), ("of", 16, 7.1, 7.3), ("27.88", -1, 7.3, 9.2), ("-", -1, 9.6, 10.2), ("25.03.", -1, 10.3, 11.7),
             ("At", 26, 12.5, 12.8), ("34", -1, 12.8, 13.5), ("layers", 28, 13.5, 14.0), ("the", 29, 14.1, 14.2), ("twin", 30, 14.2, 14.6), ("wins.", 31, 14.6, 15.0)]

    def make(self):
        import make_beats_input as mb
        seg = {"key": "n-01", "text": self.TEXT}
        words = [{"w": w, "si": si, "s": s, "e": e} for w, si, s, e in self.WORDS]
        n = len(self.TEXT.split())
        sents = [x for x in __import__("re").split(r"(?<=[.!?])\s+", self.TEXT.strip()) if x]
        a = len(sents[0].split())
        lines = [{"line": 0, "text": sents[0], "start": 0.0, "end": 11.7, "wordFrom": 0, "wordTo": a - 1},
                 {"line": 1, "text": sents[1], "start": 12.5, "end": 15.0, "wordFrom": a, "wordTo": n - 1}]
        meta = {"duration": 15.5}
        return mb, mb.repair_segment(seg, meta, {"start": 0, "end": 16.5, "dur": 16.5}, {"lines": lines}, words, 0.6), n

    def test_digit_runs_cover_their_spoken_number_words(self):
        mb, (rep, _cmp, _empty, n_digits), n = self.make()
        self.assertEqual(n_digits, 19)                       # 4 + 5 (with 'percent') + 9 (the difference) + 1 ('thirty-four')
        l0 = rep[0]["words"]
        self.assertTrue(all(w["start"] is None and w["est"] == "digits" for w in l0[4:8]))      # twenty-seven point eight eight
        self.assertEqual(l0[8]["start"], 4.1)                                                   # 'to' stays aligned (3.5 + lead 0.6)
        # the estimate of each word lies inside the span of its digit token (1.3 to 3.2 + 0.6) and the words keep their order
        est = [w["startEst"] for w in l0[4:8]]
        self.assertEqual(est, sorted(est)); self.assertGreaterEqual(est[0], 1.9 - 1e-6); self.assertLessEqual(est[-1], 3.8 + 1e-6)

    def test_a_number_the_digits_cover_is_not_left_out_of_its_line_and_coverage_counts_it(self):
        mb, (rep, _c, _e, n_digits), n = self.make()
        # the second sentence starts with a matched word: its line must start there; the digits of '34' (inside line 1) are covered
        self.assertAlmostEqual(rep[1]["wavStart"], 12.5)
        aligned = sum(1 for r in rep for w in r["words"] if w["start"] is not None)
        self.assertEqual(aligned, n - n_digits - sum(1 for r in rep for w in r["words"] if w["start"] is None and w.get("est") != "digits"))
        cov = (aligned + n_digits) / n
        self.assertGreater(cov, 0.95)
        self.assertLess(aligned / n, 0.6)                    # the old measure would have failed this segment (a numbers-heavy one)

    def test_gap_with_a_plain_word_is_not_covered_and_still_gets_an_estimate(self):
        mb = __import__("make_beats_input")
        sw = "the answer is twenty five and then done".split()
        words = [{"w": "the", "si": 0, "s": 0.0, "e": 0.2}, {"w": "answer", "si": 1, "s": 0.2, "e": 0.6}, {"w": "is", "si": 2, "s": 0.6, "e": 0.8},
                 {"w": "25", "si": -1, "s": 0.8, "e": 1.4}, {"w": "done", "si": 7, "s": 2.0, "e": 2.4}]
        fills, runs = mb.digit_fills(sw, words)
        self.assertEqual(fills, {})                          # 'then' sits in the gap and is not a number word: nothing is claimed
        ws = [{"n": i, "w": w, "start": None, "end": None} for i, w in enumerate(sw)]
        ws[0].update(start=0.0, end=0.2); ws[7].update(start=2.0, end=2.4)
        mb.estimate_untimed(ws, 0.0, 2.4)
        for w in ws[1:7]:
            self.assertIn("startEst", w); self.assertEqual(w["est"], "gap"); self.assertGreaterEqual(w["startEst"], 0.2); self.assertLessEqual(w["endEst"], 2.0 + 1e-9)
        self.assertEqual([w["startEst"] for w in ws[1:7]], sorted(w["startEst"] for w in ws[1:7]))

    def test_number_words(self):
        mb = __import__("make_beats_input")
        self.assertTrue(all(mb.is_number_word(w) for w in ("twenty-seven", "point", "percent,", "Zero", "hundred")))
        self.assertFalse(any(mb.is_number_word(w) for w in ("layers", "twin", "percentage", "and")))
        self.assertTrue(mb.is_number_gap("one hundred and ten".split(), [0, 1, 2, 3]))
        self.assertFalse(mb.is_number_gap("and ten".split(), [0, 1]))


class BeatsEstimates(AudioCase):
    def setUp(self):
        super().setUp()
        self.script_slice("1-3")
        h.make_fake_audio(self.work)

    def test_every_untimed_word_has_an_ordered_estimate_inside_its_line_and_the_table_shows_it(self):
        rc, out = h.tool("make_beats_input.py", work=self.work)
        self.assertEqual(rc, 0, out)
        doc = json.load(open(os.path.join(self.ad, "beats-input.json")))
        n_untimed = 0
        for seg in doc["segments"]:
            self.assertIn("numberWords", seg)
            for ln in seg["lines"]:
                prev = ln["start"] - 1e-6
                for w in ln["words"]:
                    t = w["start"] if w["start"] is not None else w["startEst"]
                    if w["start"] is None:
                        n_untimed += 1
                        self.assertIn(w["est"], ("gap", "digits")); self.assertLessEqual(w["startEst"], w["endEst"])
                        self.assertLessEqual(ln["start"] - 1e-6, t); self.assertLessEqual(t, ln["end"] + 1e-6)
                    self.assertGreaterEqual(t, prev - 1e-9); prev = t
        self.assertEqual(n_untimed, 2)
        table = h.read(os.path.join(self.ad, "line-word-table.md"))
        self.assertRegex(table, r"\d+ \S+@~\d+\.\d\d")
        self.assertIn("B.fEst", table)
        # an estimate that leaves its line or goes backwards fails validation
        w0 = next(w for ln in doc["segments"][0]["lines"] for w in ln["words"] if w["start"] is None)
        w0["startEst"] = 999.0
        json.dump(doc, open(os.path.join(self.ad, "beats-input.json"), "w"))
        rc, out = h.tool("make_beats_input.py", "--validate-only", work=self.work)
        self.assertEqual(rc, 1); self.assertIn("is outside its line", out)

    def test_low_coverage_message_names_the_remedy_and_lists_unmatched_words(self):
        words = os.path.join(self.ad, "narration", "t1-02.words.json")
        doc = json.load(open(words))
        for w in doc["words"][:-3]:
            w["si"] = -1
        json.dump(doc, open(words, "w"))
        lines = json.load(open(os.path.join(self.ad, "lines.json")))
        lines["segments"]["t1-02"]["matched"] = 3
        json.dump(lines, open(os.path.join(self.ad, "lines.json"), "w"))
        rc, out = h.tool("make_beats_input.py", "--min-coverage", "0.5", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("--min-coverage", out); self.assertIn("HANDOFF-notes.md", out); self.assertIn("unmatched words of t1-02", out)


class AssemblePrep(AudioCase):
    def setUp(self):
        super().setUp()
        if not shutil.which("node"):
            self.skipTest("node not installed")
        self.script_slice("1-3")
        h.make_fake_audio(self.work)
        self.assertEqual(h.tool("make_beats_input.py", work=self.work)[0], 0)
        self.render = os.path.join(self.work, "render")
        open(os.path.join(self.ad, "narration.wav"), "wb").write(b"RIFF")
        self.keys = ["t1-01", "t1-02", "t1-03"]

    def make_parts(self, real=False):
        import hashlib
        for k in self.keys:
            d = os.path.join(self.render, k)
            os.makedirs(d, exist_ok=True)
            mp4 = os.path.join(d, f"part-{k}.mp4")
            if real:
                win = json.load(open(os.path.join(self.ad, "timeline.json")))["windows"][k]["dur"]
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=gray:s=64x36:r=30", "-t", str(win), "-pix_fmt", "yuv420p", mp4], check=True)
            else:
                open(mp4, "wb").write(b"not a video " + k.encode())
            sha = hashlib.sha256(open(mp4, "rb").read()).hexdigest()
            json.dump({"segment": k, "scene_reported_by_page": k, "role": "final", "port": 1, "mode": "gpu", "frames": 1, "sha256": sha}, open(os.path.join(d, f"part-{k}.render.json"), "w"))

    def prep(self, *extra):
        return h.tool("assemble-prep.mjs", "--parts-dir", self.render, *extra, work=self.work)

    def test_writes_manifest_timeline_and_narration(self):
        self.make_parts()
        rc, out = self.prep("--name", "demo")
        self.assertEqual(rc, 0, out)
        a = os.path.join(self.work, "assemble")
        manifest = json.load(open(os.path.join(a, "manifest.json")))
        self.assertEqual(sorted(manifest["segments"]), self.keys)
        self.assertEqual(manifest["segments"]["t1-02"], {"host": "html", "scene": "t1-02"})
        tl = json.load(open(os.path.join(a, "timeline.json")))
        beats = json.load(open(os.path.join(self.ad, "beats-input.json")))
        self.assertEqual(tl["total"], beats["total"])
        self.assertEqual(tl["windows"]["t1-02"], {"start": beats["segments"][1]["t0"], "end": beats["segments"][1]["t1"], "dur": beats["segments"][1]["windowDur"]})
        self.assertTrue(os.path.exists(os.path.join(a, "narration.wav")))
        self.assertIn("assemble.mjs --script", out)
        self.assertIn("--parts-dir", out)

    def test_refuses_a_missing_part_and_a_part_for_another_segment(self):
        self.make_parts()
        os.remove(os.path.join(self.render, "t1-02", "part-t1-02.mp4"))
        rc, out = self.prep()
        self.assertEqual(rc, 1)
        self.assertIn("t1-02: no part at", out)
        self.make_parts()
        side = os.path.join(self.render, "t1-03", "part-t1-03.render.json")
        doc = json.load(open(side))
        doc["segment"] = "t1-01"
        json.dump(doc, open(side, "w"))
        rc, out = self.prep()
        self.assertEqual(rc, 1)
        self.assertIn('rendered for segment "t1-01"', out)

    def test_refuses_windows_that_do_not_tile(self):
        self.make_parts()
        p = os.path.join(self.ad, "beats-input.json")
        doc = json.load(open(p))
        doc["segments"][2]["t0"] += 1
        json.dump(doc, open(p, "w"))
        rc, out = self.prep()
        self.assertEqual(rc, 1)
        self.assertIn("window gap or overlap at t1-03", out)

    def test_shared_assemble_accepts_the_prepared_folder(self):
        if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
            self.skipTest("ffmpeg not installed")
        assemble = os.path.join(h.SHARED_TOOLS, "assemble.mjs")
        if not os.path.exists(assemble):
            self.skipTest("the shared assemble.mjs is not in this checkout")
        self.make_parts(real=True)
        tl = json.load(open(os.path.join(self.ad, "timeline.json")))
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:sample_rate=22050", "-t", str(tl["total"]), "-ac", "1", os.path.join(self.ad, "narration.wav")], check=True)
        rc, out = self.prep("--name", "demo")
        self.assertEqual(rc, 0, out)
        a = os.path.join(self.work, "assemble")
        p = subprocess.run(["node", assemble, "--script", os.path.join(self.ad, "script.json"), "--work", a, "--name", "demo", "--parts-dir", self.render],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertIn("audio ok", p.stdout)
        self.assertTrue(os.path.exists(os.path.join(a, "demo.mp4")))


if __name__ == "__main__":
    unittest.main()
