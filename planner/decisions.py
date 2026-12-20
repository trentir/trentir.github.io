"""Generate bilingual variants of existing solo decisions."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import runner as run
import support, solo

GAME = support.ROOT
CATALOG = GAME / 'src/game/content/dialogues/decision-actions.json'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--live', action='store_true')
    mode.add_argument('--check',type=Path)
    args=parser.parse_args()
    out=args.out.resolve()
    out.mkdir(parents=True)
    if args.check:
        data=solo.engine(GAME,'stories',support.parse(support.read(args.check)))
        run.save(out/'decisions.json',data)
        return
    runner = run.Runner(out, {'config': run.DEFAULTS})
    catalog = support.parse(support.read(CATALOG))
    texts = solo.engine(GAME,'catalog')
    def write(key):
        actions = {a: texts.get('choice.'+a, a) for a in catalog[key]}
        prompt = """Напиши две разные короткие интерактивные сцены A1–A2 для симулятора жизни. Верни только JSON массив из 2 объектов
{"title":"...","context":"...","speaker":"...","hint":"...","vocabulary":[{"en":"...","ru":"..."}],"scene":{"en":"...","ru":"..."},"choices":{"actionId":{"en":"...","ru":"..."}}}.
Все ключи действий строго из списка, ровно по одной естественной реплике от первого лица для каждого. Русский перевод точный на ты без указания пола игрока. title (до 70 символов), context (обстоятельства до 280 символов), speaker (роль до 50), hint (намёк до 180) на русском. В scene только одна английская реплика до 16 слов с переводом. Каждый ответ до 12 английских слов. Одна языковая трудность, простые слова. vocabulary — 1–5 коротких выражений дословно из реплик с русским значением. Выбор намерения, без теста. Никаких обещаний последствий, сумм или выдуманных биографических фактов. Без инструментов.
marriage: в первом варианте пара встречается, cohabit значит съехаться, во втором уже живёт вместе, cohabit значит продолжить жить вместе без брака, keepDating значит снова жить отдельно и встречаться. Обязательно {partner} в context.
relationship: использовать {name} в context, выбор начать отношения или остаться самостоятельно.
job: от одной до трёх вакансий. offer — одна универсальная реплика выбора вакансии с обязательным {job} как отдельным названием профессии после тире в обеих версиях. wait — отказаться и продолжить поиск.
children: первый вариант детей пока нет, второй дети уже есть, childfree значит больше не планировать детей навсегда, waitChild отложить на несколько лет.
apprenticeship: сохранить сроки обучения, keepJob — отказаться от обучения без предположения о текущей занятости.
balance: 40 лет. Не предполагать наличия детей или партнёра.
""" + support.dump(dict(decision=key, actions=actions))
        prompt += "\nПиши только про " + key + ". Ровно ДВА объекта. Прямой диалог, естественные ответы собеседнику, разные начала фраз, избегай повтора I want. Деталь должна влиять на смысл. Не подставляй конкретные значения вместо фигурных скобок! job: только принятие готового предложения, без конкретной профессии, графика, числа предложений и условий, {job} обязательно в offer."
        for _ in range(3):
            try:
                rows = support.parse(runner.call('worker',key,prompt))
                support.check(isinstance(rows,list) and len(rows)==2,'Нужно 2 сцены')
                for row in rows:
                    support.check(set(row['choices'])==set(actions),'Сохрани ключи действий')
                    for lang in ('en','ru'):
                        token = {'marriage':'{partner}', 'relationship':'{name}'}.get(key,'')
                        support.check(token in row['context'], 'Нет '+token)
                        if key=='job':
                            support.check('{job}' in row['choices']['offer'][lang],'Нет {job}')
                baseline = support.parse(support.read(CATALOG.with_name('decision-stories.json')))
                solo.engine(GAME,'stories',{**baseline,key:rows})
                return rows
            except (ValueError,TypeError,KeyError) as error:
                prompt += '\nИсправь ошибку: '+str(error)
        raise ValueError(key)
    with ThreadPoolExecutor(max_workers=run.DEFAULTS['parallel']) as pool:
        data = dict(zip(catalog,pool.map(write,catalog)))
    run.save(out/'draft.json',data)
    data=solo.engine(GAME,'stories',data)
    issues = support.parse(runner.call('review','decisions','Проверь естественность, точность переводов и намерения. Только JSON массив замечаний или []. Без инструментов. marriage и children различают до и после совместного проживания и рождения детей соответственно. '+support.dump(data)))
    run.save(out/'review.json',issues)
    support.check(issues==[], 'Исправь draft.json по review.json перед импортом')
    run.save(out/'decisions.json',data)

if __name__ == '__main__':
    main()
