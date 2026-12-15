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
