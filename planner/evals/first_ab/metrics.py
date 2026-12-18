"""Export run costs and prompt hashes without storing local CLI paths or session logs."""
from pathlib import Path
from collections import Counter
import json
import hashlib

def signature(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

stats={}
for path in sorted(Path('attempts').glob('*/*/*/meta.json')):
    meta=json.loads(path.read_text())
    key=meta['key']
    assert key not in stats and meta['status']=='received'
    if meta['role']=='worker':
        variant,name=key.split('_',1)
        prompt,=Path(variant).glob('*/prompts/'+name+'.txt')
        assert signature(prompt)==meta['prompt_sha256']
        result=prompt.parents[1]/'results'/(name+'.json')
        assert signature(result)==signature(path.with_name('response.txt'))
    stats[key]={k:meta[k] for k in ('model','effort','prompt_sha256','usage')}
    stats[key]['response_sha256']=signature(path.with_name('response.txt'))
for prefix in ['A_', 'B_', 'game', 'language']:
    costs=Counter()
    for key,entry in stats.items():
        if key.startswith(prefix):
            costs.update(entry['usage'])
    print(prefix,costs)
Path('metrics.json').write_text(json.dumps(stats,indent=2)+'\n')
