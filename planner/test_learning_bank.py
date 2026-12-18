"""Integrity checks for the bilingual teaching examples and their prompt excerpts."""
import json
import unittest

import build


class LearningBank(unittest.TestCase):
    def test_examples(self):
        rows = json.loads(build.read(build.GAME / "09-learning-example-bank.json"))["examples"]
        targets = json.loads(build.read(build.GEN / "learning-targets.json"))
        by_id = {r["id"]: r for r in rows}
        self.assertEqual(len(by_id), len(rows))
        covered = set()
        for row in rows:
            with self.subTest(example=row["id"]):
                self.assertTrue(set(row["language_targets"]) <= targets.keys())
                if row["kind"] == "anti_pattern":
                    bad = row["anti_pattern"]
                    self.assertTrue(all(bad[k] for k in ("input", "problem_ru", "repair_ru")))
                    self.assertNotEqual(by_id[bad["related_example_id"]]["kind"], "anti_pattern")
                    continue
                covered.update(row["language_targets"])
                self.assertTrue(all(row[k] for k in ("facts_ru", "context_ru", "contrast_ru",
                                                      "objective_ru", "speaker_ru")))
                choices = {c["choice_id"]: c for c in row["choices"]}
                self.assertEqual(len(choices), len(row["choices"]))
                self.assertGreaterEqual(len(choices), 2 if row["kind"] == "meaning_choice" else 1)
                for level, field in (("a1_a2", "text_ru"), ("b1_b2", "text_en")):
                    self.assertTrue(row["prompt"][level] and row["hints"][level][field])
                    cases = [a for a in row["answer_cases"] if a["level"] == level]
                    self.assertEqual({a["resolution"] for a in cases}, {"correct", "form_error", "clarify"})
                    self.assertEqual(len({a["text"] for a in cases}), len(cases))
                    for key, c in choices.items():
                        self.assertTrue(c["intent_ru"] and c["listener_en"][level])
                        self.assertTrue(all(c["outcome"][k] for k in ("id", "listener_ru", "effect_ru")))
                        self.assertTrue(any(a["resolution"] == "correct" and a["choice_id"] == key
                                            and a["text"] == c["utterances"][level] for a in cases))
                    for a in cases:
                        if a["resolution"] == "clarify":
                            self.assertTrue(a["clarification_en"])
                            self.assertIsNone(a.get("choice_id"))
                        else:
                            self.assertIn(a["choice_id"], choices)
                            if a["resolution"] == "form_error":
                                self.assertTrue(a["explanation_ru"])
                                self.assertEqual(a["correction"], choices[a["choice_id"]]["utterances"][level])
                    edu = dict(target=row["language_targets"][0], level=level, exercise_type=row["kind"])
                    excerpt = build.examples([row], edu, row["domain"])[0]
                    self.assertEqual(excerpt["hints"], [row["hints"][level]])
                    self.assertNotIn("answer_cases", excerpt)
                    for c in excerpt["choices"]:
                        self.assertEqual(c["listener_en"], choices[c["choice_id"]]["listener_en"][level])
        self.assertEqual(covered, set(targets))
