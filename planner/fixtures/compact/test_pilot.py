"""Recompile the same ten briefs with both levels and all four modes. No API calls."""
from pathlib import Path
import sys
import json
import tempfile

base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parents[1]))
import compact
import build

jobs=json.loads((base/'jobs.json').read_text())
texts=json.loads((base/'text.json').read_text())
fixes=json.loads((base/'edits.json').read_text())
for level in ['a1_a2','b1_b2']:
    plan=json.loads((base/(level+'.json')).read_text())
    subset={k:jobs[k] for k in plan['events']}
    rows={k:texts[k] for k in subset}
    for k,row in rows.items():
        try:
            compact.compile_event(plan,k,jobs[k],row,{})
        except ValueError as exc:
            print('Редакторская проверка:',exc)
            if k not in fixes:
                raise
            row.update(fixes[k])
    with tempfile.TemporaryDirectory() as tmp:
        compact.compile_package(plan,subset,rows,{k:{} for k in subset},Path(tmp)/level,level)
