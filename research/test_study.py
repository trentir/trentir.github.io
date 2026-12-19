import tempfile
import unittest
from argparse import Namespace
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from research import study


class StudyTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.args = Namespace(out=Path(tmp.name), url="https://example.org",
                              action="run", level="min", model="fake", timeout=5,
                              notes_only=False)
        self.ok = (dict(status="ok", report="test", sources=[self.args.url]), {})

    @patch.object(study, "worker")
    def test_resume(self, worker):
        worker.side_effect = [self.ok, (dict(status="blocked", report="нет данных"), {})]
        with redirect_stdout(StringIO()):
            with self.assertRaisesRegex(ValueError,"нет данных"):
                study.study(self.args)
            self.assertTrue((self.args.out/"report.md").exists())
            worker.side_effect = None
            worker.return_value = self.ok
            self.args.url = None
            for level in ("min","opt","full","full"):
                self.args.level = level
                study.study(self.args)
            self.assertEqual(worker.call_count,9)
            self.assertEqual((self.args.out/"report.md").read_text().count("## "),8)
            self.args.url = "https://example.net"
            with self.assertRaises(ValueError):
                study.study(self.args)

    @patch.object(study, "worker")
    def test_notes(self, worker):
        self.args.notes_only = True
        self.args.action = "next"
        (self.args.out/"notes.md").write_text("эпизод 1")
        worker.return_value = (dict(status="ok", report="test", sources=["notes.md"]), {})
        with redirect_stdout(StringIO()):
            study.study(self.args)
        self.assertEqual(worker.call_count,1)
        self.assertFalse(worker.call_args.args[1])
        self.assertIn("эпизод 1",worker.call_args.args[0])

    def test_missing_notes(self):
        url = "https://example.org/"
        data = dict(status="ok", report="test", sources=[url])
        question = study.prompt(1, [data], "  ", url, False)
        self.assertNotIn("notes.md", question)
        data["sources"].append("notes.md")
        self.assertEqual(study.validate(data, "", {url})["sources"], [url])
        with self.assertRaises(ValueError):
            study.validate(data, "", set())
        with self.assertRaises(ValueError):
            study.validate(dict(data, report="[test](notes.md)"), "")
        with self.assertRaises(ValueError):
            study.validate(dict(data, sources=["notes.md"]), " ")
