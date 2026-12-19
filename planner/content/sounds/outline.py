"""Fixed authored beats. Each chapter offers two mutually exclusive routes."""
from pathlib import Path
import json

rows = {}


def scene(key,title,goal,recipe,*answers):
    rows[key]=dict(level='a1_a2',age=age,goal=title,facts=goal,answers=answers,recipe=recipe)


age=[9,11]
scene('yard','Звуки двора','В школе собирают звуковую карту двора. На диктофоне осталось место для одной записи. Ворота скрипят как кит, у ребят во дворе свой футбольный клич. Выбор сохраняется.','preference','I prefer the gate.','I prefer the team.')
scene('whale','Кит у подъезда','Раньше записали скрип ворот для звуковой карты. Соседи приняли его за кита. Реши, раскрывать ли секрет записи.','plain','Подписать запись','Оставить загадкой')
scene('chant','Голос трибуны','Для карты двора записан футбольный клич. Капитан зовёт исполнить его на школьной игре вместе с ним вдвоём или с командой.','group_scope','I’ll sing with you.','I’ll sing with the team.')
scene('rain','Дождь в коробке','В открытой студии шумов мастер учит делать звук дождя из гороха и коробки. Попроси показать приём.','question_order','Can you show me how to make rain?')
scene('owl','Ночная птица','На школьном радио нужна запись совы. Можно самому изобразить её голос или пропустить пробу. При согласии запись сейчас уходит на монтаж, готовый выпуск будет через месяц.','modal_availability','I can do it.','I can’t do it.')
scene('hoot','Второй голос','Месяц назад ты записал голос совы. Выпуск готов. В ответ на твою сову в записи вдруг слышно настоящее уханье. Выбери, когда послушать премьеру с редактором.','time_order','Let’s listen before lunch.','Let’s listen after lunch.')

age=[14,16]
scene('band','Группа в гараже','Группа из соседнего гаража ищет гостя для записи песни. Можно принести один звук на пробу или стать постоянным участником субботних репетиций.','frequency','I can come just this Saturday.','I can come every Saturday.')
scene('guest','Одна строчка','После одной гостевой репетиции группа просит выбрать подпись к твоей единственной строчке на обложке.','plain','Указать имя','Взять псевдоним')
scene('regular','Ключ от гаража','Герой регулярно репетирует в гараже. Принесли ключ и новый пульт. Нужно решить, кто проверит пульт перед записью.','task_sharing','Can you test the mixer?','Can you help me test the mixer?')
scene('loop','Бесконечный такт','На бесплатной встрече музыкантов ты слышишь ритм, повторяющийся без барабанщика. Попроси ведущую показать, как это записать.','question_order','Can you show me how to record a loop?')
scene('screen','Кино без звука','Киноклуб ищет человека, который сыграет шум шагов на показе немой комедии через месяц. Для этого нужны твои старые ботинки. Согласие подтверждает участие, отказ оставляет вечер свободным.','modal_availability','I can play the footsteps.','I can’t play the footsteps.')
scene('shoes','Две левые ноги','Подтверждено участие в озвучке шагов. Через месяц на показе комедии на сцене твои ботинки и пара огромных ласт. Выбери звук для походки сыщика.','preference','I prefer the boots.','I prefer the flippers.')

age=[21,26]
scene('station','Два перрона','Музей транспорта просит выбрать звук для входа в имитацию ночного поезда. Есть запись объявления и запись колёс. Можно включить только одну.','preference','I prefer the announcement.','I prefer the wheels.')
scene('names','Конечная станция','Для входа в вагон музея выбрано объявление. Диктор предлагает тебе придумать название последней станции вымышленного маршрута.','plain','Назвать в честь родной улицы','Взять название с детского рисунка')
scene('beat','Стук колёс','Для музейного вагона выбрана запись колёс. Она сбивается на стыке. Звукорежиссёр может починить запись один или научить тебя в процессе.','task_sharing','Can you fix the recording?','Can you help me fix the recording?')
scene('river','Под мостом','На открытой прогулке у моста лодочник готов провести тебя туда, где эхо повторяет слова. До заката видны пролёты, после него уходят шумные катера.','time_order','Let’s go before sunset.','Let’s go after sunset.')
scene('letter','Письмо из будущего','Городская библиотека принимает аудиописьма самому себе. Можно записать и отправить своё на месяц вперёд или уйти с пустой кассетой.','plain','Отправить себе голосовое письмо','Забрать чистую кассету')
scene('answer','Собственный почерк','Библиотекарь вернул твоё аудиописьмо через месяц. Рядом есть кабина для прослушивания. Предложи включить его сейчас или забрать домой.','preference','I prefer the booth.','I prefer my room.')

age=[48,56]
scene('hall','Тихий зал','В старом зале предлагают провести встречу для новичков. Разово в эту субботу или каждую субботу. Есть желание и время, но регулярный формат займёт выходные.','frequency','I can come just this Saturday.','I can come every Saturday.')
scene('once','Урок на ладони','Герой согласился только на разовую встречу в старом зале. Участница просит оставить группе один простой способ показать ритм без инструментов.','plain','Показать ритм ладонями','Научить отбивать его шагами')
scene('course','Первый ряд','Ты ведёшь регулярные встречи в старом зале. Участники впервые хотят выступить. Выбери, кому составить программу.','task_sharing','Can you plan the show?','Can you help me plan the show?')
scene('tape','Карандаш и плёнка','В мастерской реставрации можно освоить починку старых кассет. Мастер дал карандаш и учебную кассету с вытянутой лентой.','question_order','Can you show me how to fix this tape?')
scene('tower','Город на минуту','Редакция городского радио приглашает тебя выбрать минуту звука для ночного эфира через месяц. При согласии участие подтверждено, при отказе эфир ведёт редактор.','modal_availability','I can join you.','I can’t join you.')
scene('quiet','Минута тишины','Ты согласился на ночной эфир. Месяц спустя у микрофона нужно выбрать между записью первого утреннего трамвая и минутой тишины в городе после снегопада.','preference','I prefer the tram.','I prefer the snow.')

if __name__=='__main__':
    jobs={k:{field:v for field,v in row.items() if field!='recipe'} for k,row in rows.items()}
    for key in list(jobs)[5::6]:
        jobs[key]['age']=[jobs[key]['age'][0],jobs[key]['age'][1]+1]

    # Stable chapter topology: one choice, two mutually exclusive echoes,
    # an optional workshop and an invitation with a delayed resolution.
    rules={}
    for i,chapter in enumerate(['yard','band','museum','hall']):
        first,left,right,skill,offer,follow=list(rows)[6*i:6*i+6]
        # Keep each arc inside its age band. The follow-up must cover December.
        lo,hi=jobs[first]['age']
        jobs[first]['age']=[lo,lo]
        jobs[offer]['age']=[hi,hi]
        jobs[follow]['age']=[hi,hi+1]
        route=chapter+'_route'
        decision=chapter+'_offer'
        split=i in (1,3)
        rules[first]=dict(record=route,label=rows[first]['goal'],actions=['try_once','join'] if split else ['choose_first','choose_second'],significance='major')
        rules[first]['from']='open'
        for key,state in zip((left,right),('once','regular') if split else ('first','second')):
            rules[key]={'record':route,'from':state}
        rules[skill]=dict(origin='player_initiated',actions=['practice'] if rows[skill]['recipe']=='question_order' else ['react','react'],significance='minor')
        rules[offer]={'record':decision,'label':rows[offer]['goal'],'from':'open','actions':['accept','decline']}
        rules[follow]={'record':decision,'from':'pending','origin':'scheduled','after':offer,'actions':['complete','complete']}
    for k,r in rules.items():
        r['recipe']=rows[k]['recipe']
    # Two separate authored events. A past fact gates each one.
    for key,title,facts,state in [
            ('reunion','Скрип на старой плёнке','В детстве герой записал скрип ворот для карты двора.','first'),
            ('chorus','Двенадцатый игрок','В детстве герой записал клич дворовой команды.','second')]:
        jobs[key]=dict(level='a1_a2',age=[67,72],goal=title,facts=facts,
                       answers=['Оставить запись в архиве','Передать запись детям'])
        rules[key]={'record':'yard_route','from':state,'recipe':'plain','significance':'major'}
    Path(__file__).with_name('jobs.json').write_text(json.dumps(jobs,ensure_ascii=False,indent=2)+'\n')
    Path(__file__).with_name('rules.json').write_text(json.dumps(rules,ensure_ascii=False,indent=2)+'\n')
