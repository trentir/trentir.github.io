"""Compile a small authored package to the existing planner_v1 runtime, offline."""
import argparse
from pathlib import Path
import json
import subprocess
import tempfile

import author
import build
from build import check, parse, read, dump
from lessons import lesson, LESSONS, MODES

ROOT = build.HERE.parent
# The source is declarative. Only these operations may write world state.
ACTIONS = {'accept': 'pending', 'decline': 'declined', 'complete': 'done',
           'try_once': 'once', 'join': 'regular', 'choose_first': 'first',
           'choose_second': 'second', 'practice': None, 'react': None}


def make_plan(name, jobs, rules):
    build.ident(name)
    check(jobs and jobs.keys()==rules.keys(),'Разные наборы заданий и правил')
    level=next(iter(jobs.values()))['level']
    p=dict(package=name,size=len(jobs),level=level,coverage={},education={},extensions={},
           facts={},opportunities={},events={})
    for key, job in jobs.items():
        build.ident(key)
        check(job['level']==level, key+' — уровень')
        r=rules[key]
        target=r['recipe']
        low, high=job['age']
        stage=next((k for k,(a,b) in build.STAGES.items() if a<=low<=high<=b),None)
        check(stage,key+' — возраст')
        domain=r.get('domain','culture')
        cell=domain+'_'+stage
        p['coverage'].setdefault(cell,dict(stage=stage,domain=domain,count=0))['count']+=1
        fits={}
        if target!='plain':
            mode=r.get('mode',MODES[target])
            l=lesson(level,target,job['answers'],mode)
            g=p['education'].setdefault(target,dict(topic=l['topic'],contrast=LESSONS[target][1],
                exercise_type=l['exercise_type'],modes=[],count=0))
            g['count']+=1
            if mode not in g['modes']:
                g['modes'].append(mode)
            fits[target]=mode
        origin=r.get('origin','ambient')
        p['events'][key]=dict(opportunity=key,purpose=job['goal'],origin=origin,
            interaction='choice',repeat='once_per_life',subject=None,after=r.get('after'),
            significance=r.get('significance','normal'),fits=fits)
        p['facts'][key]=job['facts']
        entities=[]
        actions=r.get('actions',['react']*len(job['answers']))
        check(len(actions)==len(job['answers']) and all(a in ACTIONS for a in actions),key+' — действия')
        if 'record' in r:
            field=r['record']
            entities.append(field)
            ext=p['extensions'].setdefault(field,dict(meaning=r.get('label',field),
                            values=['open'],initial='open',pairs=[]))
            for action in actions:
                end=ACTIONS[action]
                if end:
                    if end not in ext['values']:
                        ext['values'].append(end)
                    if [r['from'],end] not in ext['pairs']:
                        ext['pairs'].append([r['from'],end])
        else:
            check(not any(ACTIONS[a] for a in actions),key+' — нужно состояние')
        if 'practice' in actions:
            entities.append('stat.knowledge')
        p['opportunities'][key]=dict(cell=cell,age=job['age'],goal=job['facts'],
                                     entities=entities or ['load_band'],facts=[key])
    for key,r in rules.items():
        if 'record' in r:
            ext=p['extensions'][r['record']]
            check(r['from'] in ext['values'],key+' — состояние недостижимо')
        if r.get('after'):
            parent=rules[r['after']]
            check(r.get('from')=='pending' and r.get('record')==parent.get('record')
                  and 'accept' in parent['actions'],key+' — неверная связь')
            ext['values'].append('cancelled')
            ext['pairs'].append(['pending','cancelled'])
    build.validate(p)
    return p


def compile_event(plan,key,job,row,rule):
    author.check_text(row,job['answers'])
    spec=plan['events'][key]
    prefix='event.'+plan['package']+'.'
    pres=dict(context_ru=row['context'])
    e=dict(event_id=prefix+key,content_version='planner_v1',
           topic_tags=[plan['coverage'][plan['opportunities'][key]['cell']]['domain']],
           origin=spec['origin'],interaction='choice',timing=dict(age=job['age']),
           repeat=dict(kind='once_per_life',subject=None),bindings=[],requires=[],
           presentation=pres,choices=[],outcomes=[])
    if spec['origin']=='ambient':
        e['selection']=dict(base_weight={'major':3,'normal':2,'minor':1}[spec['significance']],
                            weight_modifiers=[])
    if spec['fits']:
        target,mode=next(iter(spec['fits'].items()))
        check(row['speaker'].strip() and row['question'].strip(),key+' — нет собеседника')
        check(row['question'].casefold().strip() not in [s.casefold().strip() for s in job['answers']],
              key+' — собеседник подсказывает ответ')
        pres['prompt_en']=row['question']
        e['learning']=lesson(plan['level'],target,job['answers'],mode)
        e['learning']['topic']=plan['education'][target]['topic']
    if 'record' in rule:
        field=rule['record']
        e['bindings'].append(dict(id='progress',entity=field,selector_ru=plan['extensions'][field]['meaning']))
        e['requires'].append(dict(binding='progress',op='eq',value=rule['from']))
        if spec['after']:
            e['on_cancel']={'binding':'progress','from':'pending','to':'cancelled'}
    children=[k for k,v in plan['events'].items() if v['after']==key]
    for i,(intent,reply,result) in enumerate(row['branches']):
        oid='result_'+str(i)
        e['choices'].append(dict(choice_id='pick_'+str(i),intent_ru=intent,requires=[],outcome_ids=[oid]))
        out=dict(id=oid,weight=1,requires=[],effects=[],result_ru=result)
        if spec['fits']:
            check(reply.strip(),key+' — нет реакции')
            out['listener_en']=reply
        action=rule.get('actions',['react']*len(row['branches']))[i]
        if ACTIONS[action]:
            out['effects'].append(dict(op='set_state',binding='progress',value=ACTIONS[action]))
        if action=='accept':
            check(len(children)==1,key+' — ожидается одно продолжение')
            out['effects'].append(dict(op='schedule_event',event_id=prefix+children[0]))
        if action=='practice':
            check(len(row['branches'])==1,key+' — практика одного действия')
            e['bindings'].append(dict(id='skill',entity='stat.knowledge',selector_ru='Освоенный практический приём'))
            out['effects'].append(dict(op='adjust_stat',binding='skill',value=1))
        e['outcomes'].append(out)
    return e


def compile_package(plan,jobs,rows,rules,dest,title):
    check(set(plan['events'])==set(jobs)==set(rows)==set(rules),'Проверь ключи сцен')
    assigned=build.validate(plan)
    check(not dest.exists(),'Нужна новая папка для сборки')
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        folder=Path(tmp)/'bundle'
        (folder/'results').mkdir(parents=True)
        def save(file,obj):
            (folder/file).write_text(dump(obj)+'\n',encoding='utf-8')
        save('plan.json',plan)
        save('report.json',dict(assigned=assigned,coverage=plan['coverage']))
        save('speakers.json',{k:r['speaker'] for k,r in rows.items() if plan['events'][k]['fits']})
        (folder/'title.txt').write_text(title+'\n',encoding='utf-8')
        for k in jobs:
            save('results/'+k+'.json',compile_event(plan,k,jobs[k],rows[k],rules[k]))
        subprocess.run(['node',str(ROOT/'scripts/check-events.cjs'),'--run',str(folder)],check=True)
        folder.rename(dest)


def load(source):
    def get(file):
        return parse(read(source/(file+'.json')))
    jobs, rules, rows=get('jobs'),get('rules'),get('raw')
    if (source/'epilogue.json').exists():
        extra=get('epilogue')
        check(not rows.keys() & extra.keys(),'Повтор авторской сцены')
        rows.update(extra)
    if (source/'edits.json').exists():
        for key,patch in get('edits').items():
            check(patch.keys()<=rows[key].keys(),key+' — неизвестные поля')
            rows[key].update(patch)
    return jobs,rules,rows


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('destination',type=Path)
    cli.add_argument('--review',action='store_true',help='Перед сборкой вызвать редактора для изменённых сцен')
    args=cli.parse_args()
    jobs,rules,rows=load(args.source)
    settings=json.loads(read(args.source/'package.json'))
    plan=make_plan(settings['id'],jobs,rules)
    if args.review:
        review=author.batch({k:dict(**jobs[k],scene=rows[k],mechanics=rules[k],
            hints=compile_event(plan,k,jobs[k],rows[k],rules[k]).get('learning',{}).get('hints',[]))
            for k in jobs},review=True,offline=False)
        (args.source/'review.json').write_text(dump(review)+'\n',encoding='utf-8')
    compile_package(plan,jobs,rows,rules,args.destination,settings['title'])
