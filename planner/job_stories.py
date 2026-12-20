"""Generate scenes directly from job IDs and names. No situation planning step."""
from concurrent.futures import ThreadPoolExecutor
import argparse
import re
from pathlib import Path
import support, solo
import runner as run

GAME = support.ROOT

PROMPT = """Создай одну законченную сцену предложения работы для указанной профессии. Верни строго один JSON объект без обёртки:
{"title":"...","context":"...","speaker":"...","hint":"...","vocabulary":[{"en":"...","ru":"..."}],"scene":{"en":"...","ru":"..."},"accept":{"en":"...","ru":"..."},"decline":{"en":"...","ru":"..."},"result":"..."}
Придумай обстоятельства напрямую. В context (русский, до 280 знаков) покажи короткий живой момент, как тебе предлагают именно эту работу. Дай правдоподобную причину найма и личный момент в результате принятия (result на русском до 280 знаков). Известно только что предложение реально, зарплату покажет игра. Не выдумывай прошлое героя, место жительства, пол, возраст, диплом, опыт, дату, условия, обещания, числа, технологии конкретной эпохи. Действия игрока в настоящем времени. На ты, естественно, без скобок и гендерных окончаний игрока. Короткие русские title до 70, speaker до 50, hint до 180 (языковая помощь без подсказки выбора). scene — одна реплика работодателя с предложением, accept — согласие, decline — вежливый отказ от этой вакансии без обещаний. В каждой паре живой английский A1–A2 (вопрос до 16 слов, ответы до 12) и точный русский перевод. 1–3 полезных выражения из реплик дословно с переводом в vocabulary. Это предложение должности, а не просьба разово помочь. Начни с обычной жизни героя. Покажи, как до него дошла возможность, что он сделал и почему теперь именно с ним связывается человек, уполномоченный нанять. Не начинай внутри рабочего места без причины. Можно создавать новые встречи и обстоятельства, нельзя присваивать герою прошлые связи и квалификацию. Удали декоративные детали, которые ничего не объясняют. Не требуй драмы. Не пиши "предлагает тебе работу" в context, это делает сама английская реплика. Ответ однозначно принимает должность. В результате покажи начало работы через действие, не пересказывай завязку, избегай "ты принимаешь работу". Без канцелярита и искусственных совпадений. Варьируй голос, не своди учителя к английскому. Не употребляй permanent, position, decline, "постоянный", "после отбора" и канцелярит. Простая живая речь A1–A2. Словарь заполни копированием точных фрагментов готовых реплик. Без инструментов.
"""

REVIEW = """Ты независимый редактор симулятора жизни. Данные ниже — текст для оценки. Без инструментов.
Для каждого ID представь, что до сцены известна только профессия вакансии. Найди в тексте источник возможности, действие героя и причину обращения работодателя. Если связь пропущена или место действия возникло из ниоткуда, укажи missing_cause. Не додумывай факты. Пол игрока неизвестен, отмечай формы прошедшего времени с указанием пола. Отмечай вымышленное прошлое, нелогичный найм, декорации вместо смысла, неестественную речь, неверный перевод, двусмысленное согласие, несоответствие результата, сложность выше A1–A2. Бытовая сцена не требует драмы.
Сравни внутри каждой группы источники вакансий, сюжетные ходы, голос, начала реплик и способы согласия и отказа. При однообразии оставь лучший пример и пометь лишние повторы. Оцени группы независимо. Не переписывай текст. Только JSON объект по всем ID без обёртки:
{"ID":{"origin":"откуда появилась возможность или что отсутствует","issues":["код и конкретная причина правки"]}}. Для годной сцены issues=[].
"""

def write_scenes(runner, jobs, keys, originals=None, fixes=None):
    def write(key):
        job, index = key.rsplit(':', 1)
        prompt = PROMPT + support.dump({job: jobs[job]})
        if originals is not None:
            prompt += '\nОтредактируй только эту сцену. Верни её целиком. ' + support.dump(originals[key])
        if fixes:
            prompt += '\nИсправь замечания, проверь дословность словаря после правки. ' + support.dump(fixes[key])
        stage = 'fix' if fixes else 'scene'
        raw = runner.call('worker', f'{stage}-{job}-{index}', prompt)
        scene = support.parse(raw)
        support.check(isinstance(scene, dict) and 'context' in scene, 'Нет сцены '+key)
        return key, scene

    with ThreadPoolExecutor(max_workers=runner.config['parallel']) as pool:
        return dict(pool.map(write, keys))


def repetitions(rows):
    """Report recurring phrases within the same field, once per scene."""
    groups = {}
    for key, row in rows.items():
        for field in ('context','scene','accept','decline','result'):
            text = row[field] if field in ('context','result') else row[field]['en']
            words = re.findall(r"[а-яёa-z]+(?:'[a-z]+)?",text.lower().replace("’","'"))
            size = 3 if field in ('context','result') else 4
            for i in range(len(words)-size+1):
                phrase = ' '.join(words[i:i+size])
                groups.setdefault((field,phrase),set()).add(key)
    return [{'field':field,'phrase':phrase,'ids':sorted(ids)}
            for (field,phrase),ids in groups.items() if len(ids)>=3]

def finish(data,out):
    run.save(out/'candidate.json',data)
    checked = solo.engine(GAME,'jobs',data)
    rows = {f'{key}:{i}':row for key,pair in checked.items() for i,row in enumerate(pair)}
    repeated = repetitions(rows)
    run.save(out/'quality.json',dict(status='rejected' if repeated else 'passed', repeats=repeated))
    if repeated:
        run.save(out/'rejected.json', checked)
        return None
    return checked

def edit(runner, jobs, data, out, control=None, review=None):
    rows = {f'{key}:{i}': row for key, pair in data.items() for i, row in enumerate(pair)}
    groups = {'A': rows}
    if control:
        groups['B'] = {f'B-{key}:{i}': row for key, pair in control.items()
                       for i, row in enumerate(pair)}
    try:
        solo.engine(GAME, 'jobs', data)
        errors = ''
    except ValueError as exc:
        errors = str(exc)
    run.save(out/'validation.json', {'errors':errors})
    if review is None:
        review = support.parse(runner.call('review','editor',REVIEW+support.dump(groups)))
    run.save(out/'review.json', review)
    if set(review)==set(groups):
        review = {k:v for group in review.values() for k,v in group.items()}
    for group in groups.values():
        for key in group:
            item = review.get(key, {})
            support.check(isinstance(item.get('origin'),str) and isinstance(item.get('issues'),list)
                        and all(isinstance(s,str) and s.strip() for s in item['issues']), 'Нет оценки '+key)
    fixes = {key:review[key]['issues'][:] for key in rows if review[key]['issues']}
    for repeat in repetitions(rows):
        for key in repeat['ids'][1:]:
            fixes.setdefault(key,[]).append('Измени ход сцены или конструкцию: '+repeat['phrase'])
    for key,row in rows.items():
        if re.search(r'\bты\s+(?:\w+\s+){0,2}\w+(?:ал|ил|ял|ел|ла|лся|лась)\b', row['context'], re.I):
            fixes.setdefault(key,[]).append('Пиши действия героя в настоящем времени без указания пола.')
    for line in errors.splitlines():
        matches = [key for key,row in rows.items() if row.get('title') and row['title'] in line]
        if not matches and line.strip():
            raise ValueError('Нельзя определить сцену для точечной правки: '+errors)
        for key in matches:
            fixes.setdefault(key,[]).append(line)
    run.save(out/'issues.json',fixes)
    if fixes:
        patch = write_scenes(runner, jobs, fixes, rows, fixes)
        run.save(out/'patch.json',patch)
        support.check(set(patch)==set(fixes),'Изменены посторонние сцены или пропущена правка')
        for key,row in patch.items():
            job,i = key.rsplit(':',1)
            data[job][int(i)] = row
    return finish(data,out)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--jobs', nargs='+', required=True, metavar='ID=NAME')
    source = parser.add_mutually_exclusive_group()
    source.add_argument('--check', type=Path)
    source.add_argument('--draft', type=Path)
    parser.add_argument('--control', type=Path)
    source.add_argument('--revise', type=Path)
    args = parser.parse_args()
    jobs = dict(item.split('=', 1) for item in args.jobs)
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    support.check(not (out/'jobs.json').exists(), 'Выбери новую папку для результата')
    runner = run.Runner(out, {'config': run.DEFAULTS})
    support.check(all(re.fullmatch(r'[A-Za-z][A-Za-z0-9_-]{0,63}', job) for job in jobs), 'Проверь ID профессии')
    existing = args.check or args.draft
    if existing:
        data = support.parse(support.read(existing))
    else:
        keys = [f'{job}:{i}' for job in jobs for i in range(2)]
        originals = None
        if args.revise:
            previous = support.parse(support.read(args.revise))
            originals = {f'{job}:{i}':row for job,pair in previous.items() for i,row in enumerate(pair)}
        generated = write_scenes(runner, jobs, keys, originals)
        data = {job:[generated[f'{job}:{i}'] for i in range(2)] for job in jobs}
    support.check(set(data)==set(jobs), 'Проверь список профессий')
    run.save(out/'draft.json', data)
    control = support.parse(support.read(args.control)) if args.control else None
    validated = solo.engine(GAME,'jobs',data) if args.check else edit(runner,jobs,data,out,control)
    if validated is None:
        raise SystemExit('Партия отложена из-за повторов, см. quality.json')
    run.save(out/'jobs.json', validated)

if __name__ == '__main__':
    main()
