import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import author
import build
import compact
import lessons

SOURCE = build.HERE / 'content/sounds'
PACK = build.HERE / 'experiments/sounds'


class Compact(unittest.TestCase):
    def setUp(self):
        self.jobs, self.rules, self.rows = compact.load(SOURCE)
        self.plan = compact.make_plan('sounds', self.jobs, self.rules)

    def test_author_brief(self):
        def brief(key):
            return author.brief(self.jobs[key], self.rules[key])
        self.assertIn('кнопками', brief('whale')['task'])
        self.assertIn('единственной', brief('rain')['task'])
        self.assertIn('разницу смыслов', brief('yard')['task'])
        self.assertNotIn('follow_up', brief('yard'))
        self.assertIn('вариант 1', brief('owl')['follow_up'])
        self.assertNotIn('yard_offer', str(brief('owl')))
        self.assertIn('кнопками', brief('letter')['task'])

    def test_rebuild_without_codex(self):
        with patch.object(author.run.Runner, 'call', side_effect=AssertionError), tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)/'bundle'
            compact.compile_package(self.plan, self.jobs, self.rows, self.rules, out,
                                    build.read(PACK/'title.txt').strip())
            for p in out.rglob('*'):
                if p.is_file():
                    self.assertEqual(p.read_bytes(), (PACK/p.relative_to(out)).read_bytes(), p.name)

    def test_speaker_cannot_answer_for_player(self):
        key='loop'
        self.rows[key]['question']=self.jobs[key]['answers'][0]
        with self.assertRaisesRegex(ValueError,'подсказывает'):
            compact.compile_event(self.plan,key,self.jobs[key],self.rows[key],self.rules[key])

    def test_offline_cache_only_updates_changed_job(self):
        with tempfile.TemporaryDirectory() as tmp:
            calls=[]
            def fake(role,key,prompt):
                jobs=json.loads(prompt.splitlines()[-1])
                calls.append(list(jobs))
                return json.dumps({k:self.rows[k] for k in jobs})
            with patch.object(author.run.Runner,'call',side_effect=fake):
                cache=Path(tmp)
                pair={k:self.jobs[k] for k in ('yard','band')}
                with self.assertRaises(ValueError):
                    author.batch(pair,cache=cache)
                author.batch(pair,cache=cache,offline=False)
                author.batch(pair,cache=cache)
                pair['yard']['goal']='Другая запись'
                author.batch(pair,cache=cache,offline=False)
                self.assertEqual(calls,[['yard','band'],['yard']])

    def test_invalid_inputs(self):
        with self.assertRaises(ValueError):
            lessons.lesson('a1_a2','frequency',['Same','Same'])
        with self.assertRaises(ValueError):
            lessons.lesson('a1_a2','time_order',['Before noon','After lunch'])
        self.rules['hoot']['record']='band_offer'
        with self.assertRaises(ValueError):
            compact.make_plan('sounds',self.jobs,self.rules)

    def test_fixed_briefs(self):
        import subprocess
        subprocess.run(['python3', str(build.HERE/'fixtures/compact/test_pilot.py')],check=True)
