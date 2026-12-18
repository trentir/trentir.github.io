import sys,json,concurrent.futures
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import run
base=Path(__file__).resolve().parent
runner=run.Runner(base,dict(config=json.loads((base/'config.json').read_text())))
def generate(p):
 dest=p.parents[1]/'results'/(p.stem+'.json')
 if dest.exists():return
 response=runner.call('worker',p.parents[2].name+'_'+p.stem,p.read_text())
 dest.parent.mkdir(exist_ok=True)
 dest.write_text(response)
if __name__=='__main__':
 files=sorted(p for name in sys.argv[1:] for p in (base/name).glob('*/prompts/*.txt'))
 with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(generate,files))
