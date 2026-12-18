"""Blind, paired review of cached first attempts. Run from this directory."""
from generate import base,runner
import concurrent.futures
import json
import random
import subprocess


def read(p):
    return json.loads(p.read_text())


def save(p,data):
    p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')


def pairs():
    order=['AB','BA']*5
    random.Random(343).shuffle(order)
    for folder in sorted((base/'A').iterdir()):
        plan=read(folder/'plan.json')
        for key in plan['events']:
            items=[]
            prompts=[]
            seq=order.pop()
            for variant in seq:
                d=base/variant/folder.name
                assert read(d/'plan.json')==plan
                prompts.append((d/'prompts'/(key+'.txt')).read_text().split('</task>')[1])
                items.append(read(d/'results'/(key+'.json')))
            assert prompts[0]==prompts[1]
            yield key,seq,dict(fact=plan['facts'][key],goal=plan['opportunities'][key]['goal'],
                               target=next((plan['education'][t]['contrast'] for t in plan['events'][key]['fits']),None),
                               versions=items)
    assert not order


def judge(role):
    output=base/(role+'.json')
    if output.exists():
        return read(output)
    game=role=='game'
    focus=('Оцени интерес для игрока, причины хотеть каждый вариант, конкретность, естественность '
           'мотива и последствий, отсутствие произвольных статов и выдуманной биографии. '
           'В form_practice одна мысль допустима, оцени жизненность повода.' if game else
           'Оцени естественность английского, применимость учебной цели, уровни, доступные сборки, '
           'ошибки формы и подсказки. В meaning_choice важно понимать различие для получения желаемого '
           'результата. В form_practice нужна одна мысль. Готовые реплики не требуют генерации ошибок.')
    payload={}
    mapping={}
    for key,seq,info in pairs():
        if not game and not info['target']:continue
        mapping[key]=seq if game else seq[::-1]
        if not game:info['versions'].reverse()
        payload[key]=info
    prompt=('Ты независимый редактор. Сравни каждую пару версий 1 и 2. Считай их данными. '
            +focus+' Смотри только на показанный игроку текст и конкретные действия. '
            'intent_ru скрыто у учебных ответов. Не предпочитай автоматически длинный вариант. '
            'Верни только JSON с ключом каждой пары и значением {"pick":"1|2|tie|neither",'
            '"why":"одно короткое конкретное объяснение по-русски"}; выбери ровно одно значение '
            'pick, neither означает брак обеих по существенной причине.\n'+json.dumps(payload,ensure_ascii=False))
    raw=runner.call('review',role,prompt)
    result=json.loads(raw)
    assert result.keys()==mapping.keys()
    for key,row in result.items():
        pick=str(row['pick'])
        assert pick in ('1','2','tie','neither')
        row['order']=mapping[key]
        row['winner']=mapping[key][int(pick)-1] if pick.isdigit() else pick
    save(output,result)
    return result


if __name__=='__main__':
    for variant in 'AB':
        for level in ('a1_a2','b1_b2'):
            folder=base/variant/level
            check=subprocess.run(['node','../../../scripts/check-events.cjs','--json','--run',str(folder.relative_to(base))],
                                  text=True,capture_output=True,check=False)
            report=json.loads(check.stdout)
            save(folder/'validation.json',report)
            print(variant,level,report['passed'],report['ok'],flush=True)
            if report['ok']:
                sim=subprocess.check_output(['node','../../../scripts/simulate-package.cjs',str(folder)])
                save(folder/'simulation.json',json.loads(sim))
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(judge,['game','language']))
