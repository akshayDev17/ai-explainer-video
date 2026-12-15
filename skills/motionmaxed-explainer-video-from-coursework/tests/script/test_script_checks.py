"""The script-stage checks pass a clean fixture section and catch each seeded fault.

Run:  python3 -m unittest discover -s tests/script -v        (from the skill root; offline, no API, no browser)
"""
import json
import os
import shutil
import unittest

import helpers as h


class WorkCase(unittest.TestCase):
    def setUp(self):
        self.work = h.new_work()
        self.sd = os.path.join(self.work, "script")
        self.addCleanup(shutil.rmtree, self.work, True)
        h.recompute(self.work)

    def check_all(self, *extra):
        return h.tool("check-all.py", "--quiet", *extra, work=self.work)

    def tpl(self, old, new):
        h.edit(os.path.join(self.sd, "narration.tpl.txt"), old, new)


class CleanFixture(WorkCase):
    def test_every_check_passes(self):
        rc, out = self.check_all()
        self.assertEqual(rc, 0, out)
        self.assertIn("RESULT PASS", out)

    def test_build_makes_words_from_placeholders(self):
        self.assertEqual(h.tool("script_tools.py", "build", work=self.work)[0], 0)
        narration = h.read(os.path.join(self.sd, "narration.txt"))
        self.assertIn("two hundred thousand, seven hundred four weights", narration)
        self.assertIn("twenty fifteen", narration)
        self.assertNotRegex(narration, r"[0-9\[\]{}]")
        sentences = json.load(open(os.path.join(self.sd, "sentences.json")))
        self.assertEqual(len(sentences), 11)
        self.assertEqual(sentences[1]["values"], [3, 3, 3])      # 3x3 and 3 pixels

    def test_split_cuts_only_at_sentence_ends_and_keeps_every_word(self):
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "split", work=self.work)
        self.assertEqual(rc, 0, out)
        meta = json.load(open(os.path.join(self.sd, "segments", "segments.json")))
        self.assertEqual([m["key"] for m in meta], [f"t1-0{i}" for i in range(1, 6)])
        self.assertTrue(all(m["words"] <= 40 for m in meta))
        for m in meta:
            self.assertRegex(m["text"], r"[.?!]$")
        self.assertEqual(h.tool("script_tools.py", "splitcheck", work=self.work)[0], 0)

    def test_init_writes_stubs_without_overwriting(self):
        fresh = h.tempfile.mkdtemp(prefix="script-test-init-")
        self.addCleanup(shutil.rmtree, fresh, True)
        rc, out = h.tool("script_tools.py", "init", work=fresh)
        self.assertEqual(rc, 0, out)
        for name in ("section.json", "trace_rows.py", "ledger_rows.py", "recompute_numbers.py"):
            self.assertTrue(os.path.exists(os.path.join(fresh, "script", name)), name)
        h.write(os.path.join(fresh, "script", "trace_rows.py"), "T = [('T1', 1, 1, 'x', 'n')]\nA = []\n")
        h.tool("script_tools.py", "init", work=fresh)
        self.assertIn("T1", h.read(os.path.join(fresh, "script", "trace_rows.py")))


class SeededFaults(WorkCase):
    def test_wrong_number_is_caught_by_the_trace_and_by_the_built_table(self):
        self.tpl("[[55]] percent", "[[56]] percent")
        rc, out = self.check_all()
        self.assertEqual(rc, 1)
        rc_t, out_t = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc_t, 1, out_t)
        self.assertIn("number 56 not traceable", out_t)
        h.tool("script_tools.py", "split", work=self.work)
        h.tool("make_ledgers.py", work=self.work)
        rc_b, out_b = h.tool("trace_build.py", work=self.work)
        self.assertEqual(rc_b, 1, out_b)
        self.assertIn("UNTRACED", out_b)

    def test_digit_in_spoken_text_is_caught(self):
        self.tpl("sees [[3]] pixels along", "sees 3 pixels along")
        rc, out = h.tool("script_tools.py", "build", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("non-speakable characters", out)
        _, out_all = self.check_all()
        self.assertIn("RESULT FAIL", out_all)

    def test_unknown_tag_and_wrong_tag_are_caught(self):
        self.tpl("{T7}", "{T9}")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("unknown tag T9", out)
        self.tpl("{T9}", "{T3}")                      # exists, but its source line holds neither 3 (a size) nor 2015
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("2015 not traceable via tags ['T3']", out)

    def test_untagged_and_untraceable_sentences_are_caught(self):
        self.tpl("{T7}", "{T7} The saving also shows in [[4817]] hours of training. {A3}")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("number 4817 not traceable", out)
        self.tpl("The saving also shows in [[4817]] hours of training. {A3}", "The saving also shows in two hours of training.")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("UNTAGGED sentence", out)

    def test_untraceable_number_is_untraced_by_trace_build(self):
        self.tpl("{T7}", "{T7} The saving also shows in [[4817]] hours of training. {A3}")
        h.tool("script_tools.py", "build", work=self.work)
        h.tool("script_tools.py", "split", work=self.work)
        h.tool("make_ledgers.py", work=self.work)
        rc, out = h.tool("trace_build.py", work=self.work)
        self.assertEqual(rc, 1, out)
        self.assertRegex(out, r"UNTRACED .* 4817")

    def test_missing_tag_mid_paragraph_is_caught(self):
        self.tpl("{T1} A second", "A second")           # sentence 2 loses its tag: it merges with sentence 3
        rc, out = h.tool("script_tools.py", "build", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("a tag is missing mid-paragraph", out)

    def test_altered_segment_word_is_caught_by_splitcheck(self):
        h.tool("script_tools.py", "build", work=self.work)
        h.tool("script_tools.py", "split", work=self.work)
        h.edit(os.path.join(self.sd, "segments", "seg-03.txt"), "weights", "weight")
        rc, out = h.tool("script_tools.py", "splitcheck", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("differences: 2", out)

    def test_recompute_mismatch_is_caught_and_skips_the_trace(self):
        h.edit(os.path.join(self.sd, "recompute_numbers.py"), "200704 - 110592, 90112", "200704 - 110592, 90113")
        rc, out = self.check_all()
        self.assertEqual(rc, 1)
        self.assertRegex(out, r"recompute\s+FAIL")
        self.assertRegex(out, r"trace\s+SKIPPED")

    def test_arithmetic_row_without_a_log_entry_is_caught(self):
        os.remove(os.path.join(self.sd, "recompute_numbers.py"))
        h.write(os.path.join(self.sd, "numbers.json"), "{}")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("A2: arithmetic row with no numbers.log entry", out)

    def test_quote_not_in_its_source_lines_is_caught(self):
        h.edit(os.path.join(self.sd, "trace_rows.py"), "sees 5 pixels", "sees 6 pixels")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("script_tools.py", "trace", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("T2: quote not found in source lines 7-7", out)

    def test_source_line_in_no_ledger_row_is_caught(self):
        h.edit(os.path.join(self.sd, "ledger_rows.py"), ' ("8", "Each layer adds 2 pixels; what the stack sees", "number", ["T3"], None),\n', "")
        h.edit(os.path.join(self.sd, "ledger_rows.py"), '["T1", "T2"]', '["T1", "T2", "T3"]')
        self.assertEqual(h.tool("script_tools.py", "build", work=self.work)[0], 0)
        h.tool("script_tools.py", "split", work=self.work)
        rc, out = h.tool("make_ledgers.py", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("non-blank source lines in no ledger row: [8]", out)

    def test_unspoken_source_number_is_caught_by_the_audit(self):
        h.edit(os.path.join(self.work, "source.md"), "Each layer adds 2 pixels to what the stack sees.", "Each layer adds 2 pixels to what the stack sees, with 9 weights.")
        h.edit(os.path.join(self.sd, "trace_rows.py"), "Each layer adds 2 pixels to what the stack sees\"", "Each layer adds 2 pixels to what the stack sees, with 9 weights\"")
        h.tool("script_tools.py", "build", work=self.work)
        rc, out = h.tool("coverage_audit.py", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("UNSPOKEN", out)

    def test_cap_split_never_trims(self):
        h.tool("script_tools.py", "build", work=self.work)
        h.tool("script_tools.py", "split", "--cap", "20", work=self.work)
        self.assertEqual(h.tool("script_tools.py", "splitcheck", work=self.work)[0], 0)


class FreezeRule(WorkCase):
    def prepare(self):
        h.tool("script_tools.py", "build", work=self.work)
        h.tool("script_tools.py", "split", work=self.work)

    def test_lock_then_clean_check_passes(self):
        self.prepare()
        rc, out = h.tool("freeze-text.py", "lock", "--segments", "1-3", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("3 of 5 segments frozen", out)
        rc, out = h.tool("freeze-text.py", "check", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("2 not yet locked", out)

    def test_changed_text_after_the_lock_is_named(self):
        self.prepare()
        h.tool("freeze-text.py", "lock", "--segments", "1-3", work=self.work)
        self.tpl("Each layer adds [[2]] pixels.", "Each layer adds [[2]] more pixels.")
        self.prepare()
        rc, out = h.tool("freeze-text.py", "check", work=self.work)
        self.assertEqual(rc, 1)
        self.assertIn("FLAG t1-02: changed", out)
        self.assertNotIn("t1-01", out)
        rc, out = self.check_all()
        self.assertEqual(rc, 1)
        self.assertRegex(out, r"freeze\s+FAIL")

    def test_change_in_an_unlocked_segment_is_allowed_and_relock_accepts_a_change(self):
        self.prepare()
        h.tool("freeze-text.py", "lock", "--segments", "1-2", work=self.work)
        self.tpl("So the stack is cheaper.", "So the stack is clearly cheaper.")
        self.prepare()
        self.assertEqual(h.tool("freeze-text.py", "check", work=self.work)[0], 0)
        self.tpl("A pixel is one dot of the image.", "A pixel is one tiny dot of the image.")
        self.prepare()
        self.assertEqual(h.tool("freeze-text.py", "check", work=self.work)[0], 1)
        rc, out = h.tool("freeze-text.py", "lock", "--segments", "1-2", work=self.work)
        self.assertIn("re-locked t1-02", out)
        self.assertEqual(h.tool("freeze-text.py", "check", work=self.work)[0], 0)

    def test_check_without_a_lock_fails(self):
        self.prepare()
        self.assertEqual(h.tool("freeze-text.py", "check", work=self.work)[0], 1)


class AgentResolutions(WorkCase):
    def test_open_items_fail_only_when_resolution_is_required(self):
        rc, out = self.check_all()
        self.assertEqual(rc, 0, out)
        rc, out = self.check_all("--require-resolved")
        self.assertEqual(rc, 1)
        h.write(os.path.join(self.sd, "resolutions.txt"), "04.3 C  # connective\n03.1.n1 L10  # 'One 7x7 layer'\n03.2.n1 L11  # 'Three 3x3 layers'\n")
        rc, out = self.check_all("--require-resolved")
        self.assertEqual(rc, 0, out)


class TraceBuildTools(WorkCase):
    def prepare(self):
        for c in ("build", "split"):
            h.tool("script_tools.py", c, work=self.work)
        h.recompute(self.work)
        h.tool("make_ledgers.py", work=self.work)

    def test_built_table_matches_hand_table_on_the_fixture(self):
        self.prepare()
        rc, out = h.tool("trace_build.py", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("UNTRACED 0", out)
        rc, out = h.tool("eval_trace_build.py", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("hand pairs", out)

    def test_year_with_oh_is_read_as_a_year(self):
        import trace_build as tb
        ms = tb.number_mentions("It came out in twenty oh nine and again in twenty twelve.")
        self.assertEqual([(m["value"], m["form"]) for m in ms], [(2009, "year"), (2012, "year")])

    def test_seeded_fault_scripts_pass(self):
        self.prepare()
        rc, out = h.tool("trace_build_faults.py", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("RESULT PASS", out)
        rc, out = h.tool("trace_build_faults_small.py", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("RESULT PASS", out)

    def test_small_number_mutation_test_runs(self):
        self.prepare()
        rc, out = h.tool("small_mutation_test.py", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertIn("sentences mutated", out)

    def test_small_max_minus_one_switches_the_small_number_rules_off(self):
        self.prepare()
        rc, out = h.tool("trace_build.py", "--small-max", "-1", work=self.work)
        self.assertEqual(rc, 0, out)
        self.assertNotIn("Small numbers (D43", out)


class NumberWords(unittest.TestCase):
    def test_spell(self):
        from numwords import spell, year
        self.assertEqual(spell("10.07"), ("ten point zero seven", [10.07]))
        self.assertEqual(spell("5247")[0], "five thousand, two hundred forty-seven")
        self.assertEqual(spell("11x11"), ("eleven by eleven", [11, 11]))
        self.assertEqual(year(2009), "twenty oh nine")
        self.assertEqual(year(2012), "twenty twelve")
        self.assertEqual(year(2000), "two thousand")
        self.assertEqual(year(1900), "nineteen hundred")


if __name__ == "__main__":
    unittest.main()
