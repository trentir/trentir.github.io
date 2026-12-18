from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import build
from unittest.mock import patch

# Only the fixed task varies. The builder still reads the same bank and format rules.
if len(sys.argv)!=3 or sys.argv[1] not in ('A','B'):
    sys.exit('Usage: python3 prepare.py A|B NEW_FOLDER')
original_read=build.read
def instructions(path):
    if path == build.GEN/'event-packet.md':
        return original_read(Path(__file__).with_name({'A':'baseline.md','B':'candidate.md'}[sys.argv[1]]))
    return original_read(path)
rows=[
('radio','Школьное радио','Выбрать, что первым прозвучит в утреннем эфире','Можно начать с короткого интервью или с живого исполнения песни. Времени на оба номера нет.','preference','I prefer — выбрать один из двух номеров','ready_replies'),
('fossil','Музейная находка','Попросить научить снимать отпечаток','На открытом занятии в музее можно сделать копию окаменелости из глины. Ведущий готов показать приём.','question_order','Порядок Can + подлежащее + глагол в просьбе показать приём','chunk_builder'),
('kite','Воздушный змей','Решить, когда испытать самодельного змея','По обе стороны от обеда есть время для запуска. До обеда можно успеть на общую фотографию, после площадка почти пуста.','time_order','before / after — порядок запуска и обеда','gap_fill'),
('comic','Последний кадр','Распределить работу над последним кадром комикса','Соавтор может нарисовать кадр сам или помочь тебе нарисовать его. Оба способа подходят для сдачи в срок.','task_sharing','draw / help me draw — передать работу или сделать вместе','sentence_slots'),
('seed','Семена для клумбы','Решить, с кем поделиться редкими семенами','На школьной ярмарке остался один пакет семян. Можно подарить его соседнему классу или посадить у своего окна.','','',''),
('voice','Первый дубляж','Обсудить участие в озвучке независимого фильма','Режиссёр предлагает роль. Можно согласиться сразу или только при условии, что имя останется за титрами. Режиссёр вправе обсудить анонимность.','conditional_commitment','безусловное согласие или only if — условие об анонимности','ready_replies'),
('archive','Семейный архив','Договориться о частоте разбора старых писем','У родственника коробка писем. Можно разбирать их вместе понемногу каждую неделю или выделять один длинный вечер в месяц.','frequency','once a week / once a month — регулярность встреч','gap_fill'),
('gallery','Открытие выставки','Сообщить организатору о возможности выступить на открытии','Организатор собирает короткие рассказы посетителей. Есть выбор выступить лично или оставить аудиозапись, если лично участвовать не получится.','modal_availability','can / can’t — доступность личного выступления','sentence_slots'),
('studio','Стекольная мастерская','Уточнить способ безопасно упаковать готовую вазу','На мастер-классе гость хочет сам упаковать вазу. Мастер рядом и готов показать, как сложить коробку.','question_order','Порядок Can + подлежащее + глагол в просьбе показать приём','chunk_builder'),
('cinema','Последний сеанс','Определить судьбу старой киноафиши','Кинотеатр закрывается на ремонт. Организатор разрешил забрать подписанную афишу домой или оставить её в архиве кинотеатра.','','','')]
for level,stage,age,subset in [('a1_a2','childhood',[9,12],rows[:5]),('b1_b2','early_adulthood',[20,29],rows[5:])]:
 p=dict(package='pilot_'+level,size=5,level=level,coverage={},education={},extensions={},facts={},opportunities={},events={})
 for key,title,goal,fact,target,contrast,mode in subset:
  p['coverage'][key]=dict(domain='education' if level=='a1_a2' else 'culture',stage=stage,count=1)
  p['facts'][key]=fact
  p['opportunities'][key]=dict(cell=key,age=age,goal=goal,entities=['stat.wellbeing','load_band'],facts=[key])
  if target:p['education'][target]=dict(topic='questions' if target=='question_order' else target,contrast=contrast,exercise_type='form_practice' if target=='question_order' else 'meaning_choice',count=1,modes=[mode])
  p['events'][key]=dict(opportunity=key,purpose=title,origin='ambient',interaction='choice',repeat='once_per_life',subject=None,significance='normal',fits={target:mode} if target else {})
  p['events'][key]['after']=None
 with patch.object(build,'read',instructions):
  build.build(p,Path(sys.argv[2])/level)
