"""Checked teaching patterns. Phrases are authored before compilation, never varied in play."""
from build import check

# topic, tested contrast, RU and EN hints
LESSONS = {
    'preference': ('preferences', 'I prefer — выразить предпочтение',
                   'Сравни предметы после I prefer. Какой из них тебе ближе?',
                   'Look at what comes after the verb. Which option would you pick for yourself?'),
    'group_scope': ('pronouns', 'with — выбрать партнёра или группу',
                    'Кого включает часть фразы после with?',
                    'Who would be joining you in each case?'),
    'conditional_commitment': ('conditions', 'only if — согласие с условием',
                               'Найди часть фразы, без которой согласие станет безусловным.',
                               'Which reply makes one detail a requirement?'),
    'frequency': ('time', 'Различить интервалы или разовое и регулярное занятие',
                  'Представь отметки в календаре. Сколько раз за месяц повторится действие?',
                  'Compare how many dates you would mark in a month.'),
    'time_order': ('time', 'before / after — порядок действий',
                   'Мысленно поставь два дела на линию времени. Где на ней окажется твоё действие относительно второго?',
                   'Put the two activities on a timeline. Which comes first?'),
    'modal_availability': ('modals', 'can / can’t — подтвердить или исключить участие',
                           'Где есть отрицание? Проверь, какую форму имеет глагол после can.',
                           'Look for a negative. What form of the verb follows a modal?'),
    'task_sharing': ('requests', 'Поручить дело или попросить помощи',
                     'В каком ответе ты тоже участвуешь в работе?',
                     'Which request keeps you involved in the task?'),
    'question_order': ('questions', 'Собрать прямую просьбу с Can',
                       'Сравни утверждение и вопрос. Что меняется в начале фразы I can swim → Can I swim?',
                       'In a direct question, where does the modal go relative to the subject?')
}
GAPS = {'time_order': [('before', 'after')],
        'frequency': [('just this','every'), ('this', 'every'), ('once a week', 'once a month')]}
SLOTS = {'modal_availability': ('I ', ('can', 'can’t')),
         'task_sharing': ('Can ', ('you', 'you help me'))}
MODES = {k: 'ready_replies' for k in LESSONS}
MODES.update({k:'gap_fill' for k in GAPS}, **{k:'sentence_slots' for k in SLOTS},
             question_order='chunk_builder')


def lesson(level, target, phrases, mode=None):
    """The order of the two supplied English intentions defines the branch mapping."""
    mode = mode or MODES[target]
    topic, goal, ru, en = LESSONS[target]
    form = target == 'question_order'
    check(mode in (MODES[target], 'ready_replies') and not (form and mode!='chunk_builder'),
          'Несовместимый формат')
    check(len(phrases)==(1 if form else 2) and len(set(phrases))==len(phrases),target)
    hints = [dict(type='grammar' if form else 'meaning',
                  **({'text_ru':ru} if level=='a1_a2' else {'text_en':en}))]
    answers = []

    def answer(index, ids, error=None):
        row = dict(id='answer_'+str(len(answers)), choice_id='pick_'+str(index), selection=ids,
                   resolution='form_error' if error else 'correct')
        if error:
            row.update(correction_en=phrases[index], explanation_ru=error)
        answers.append(row)

    def options(prefix, texts):
        return [dict(id=prefix+str(i), text_en=t) for i,t in enumerate(texts)]

    if mode=='ready_replies':
        data=dict(options=options('line',phrases))
        for i in range(2):
            answer(i,['line'+str(i)])
    elif mode=='gap_fill':
        for a,b in GAPS[target]:
            if phrases[0].count(a)==1 and phrases[0].replace(a,b)==phrases[1]:
                break
        else:
            raise ValueError('Ожидалась минимальная пара '+target)
        data=dict(template_en=phrases[0].replace(a,'{gap}'), options=options('word',[a,b]))
        for i in range(2):
            answer(i,['word'+str(i)])
    elif mode=='sentence_slots':
        prefix, (first,second)=SLOTS[target]
        rest=phrases[0].removeprefix(prefix+first+' ')
        check(rest and phrases[0]==prefix+first+' '+rest and phrases[1]==prefix+second+' '+rest,
              'Неподходящая пара для слотов '+target)
        wrong='to '+rest
        if target=='task_sharing':
            verb,_,obj=rest.partition(' ')
            check(verb in ('draw','test','fix','plan') and obj,'Нужна проверенная форма глагола')
            wrong={'draw':'draws','fix':'fixes','plan':'plans','test':'tests'}[verb]+' '+obj
        data=dict(template_en=prefix+'{who} {action}', slots=[
            dict(id='who',options=options('part',[first,second])),
            dict(id='action',options=options('verb',[wrong,rest]))])
        for i in range(2):
            answer(i,['part'+str(i),'verb1'])
            answer(i,['part'+str(i),'verb0'],'После Can you и Can you help me ставим начальную форму глагола без окончания третьего лица.' if target=='task_sharing'
                   else 'После can и can’t ставим глагол без to.')
    else:
        check(phrases[0].startswith('Can you show me how to ') and phrases[0].endswith('?'),target)
        data=dict(max_chunks=3,chunks=options('piece',['you',phrases[0][8:],'Can']))
        answer(0,['piece2','piece0','piece1'])
        answer(0,['piece0','piece2','piece1'],'Для прямой просьбы поставь Can перед you.')
    return dict(level=level,topic=topic,target=target,objective_ru=goal,
                exercise_type='form_practice' if form else 'meaning_choice',
                input_mode=mode,input=data,answers=answers,hints=hints)
