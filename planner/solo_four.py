"""Four independent Sol workers, one engine-validated A1–A2 scene each."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import runner
import support
from solo import engine

CONFIG = dict(runner.DEFAULTS, worker_model="gpt-6.2-sol", worker_effort="medium")
PROMPT = """Напиши одно самостоятельное событие для симулятора жизни с английским A1–A2. Тема: %s.
Биографию героя создаёт симулятор. Известно только следующее: %s.
Придумай то, что происходит прямо сейчас. В одном-двух коротких предложениях дай ровно те детали, которые нужны для выбора. Не приписывай герою город, профессию, пол, связи, прошлые события или договорённости. Не объясняй, почему звучит английский. Сцена должна быть понятна без предыстории и продолжения.
Три разных ответа на выбор с логичными последствиями. Без инструментов, только JSON по форме:
{"title":"название","context":"ситуация","speaker":"кто говорит","en":"реплика до 16 английских слов","ru":"перевод","target":"выражение","hint":"подсказка","vocabulary":[{"en":"дословно из реплики или ответа","ru":"перевод"}],"options":[{"id":"a","en":"ответ до 12 английских слов","ru":"перевод","result":{"title":"заголовок","ru":"что произошло","effects":{"social":1}}}]}
В options три объекта с id a,b,c. У каждого разные effects из social, happiness, knowledge, health (целые ±1…3)."""


def validate(events, business=False):
    pack = dict(version=2, id="solo_four", title="Четыре истории", level="a1_a2", events=events)
    if business:
        pack.update(id="business_work", title="Работа в бизнесе")
    return engine(support.ROOT, "validate", pack)


def scene(client, job, business=False):
    index, topic = job
    key = f"business_{index}" if business else f"scene_{index}"
    facts = "у героя есть работа, должность и отрасль неизвестны" if business else "дополнительных сведений нет"
    base = PROMPT % (topic, facts)
    prompt = base
    for attempt in range(CONFIG["retries"] + 1):
        raw = client.call("worker", key, prompt)
        try:
            event = support.parse(raw)
            support.check(isinstance(event, dict), "Нужен один JSON-объект")
            event.update(id=key, topic=key, kind="meaning_choice", mode="ready_replies",
                         weight=1, age=[14, 45])
            if business:
                event.update(age=[18, 65], requires=["job"])
            return validate([event], business)["events"][0]
        except ValueError as exc:
            runner.save(client.path / f"{key}_error_{attempt+1}.json", str(exc))
            if attempt == CONFIG["retries"]:
                raise ValueError(f"{key}: {exc}") from exc
            prompt = (base + "\nИсправь предыдущий ответ:\n" + raw
                      + "\nОшибка проверки:\n" + str(exc))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--topics", nargs=4)
    parser.add_argument("--business", action="store_true", help="Работа в бизнесе, только для трудоустроенных героев")
    args = parser.parse_args()
    if args.business:
        topics = args.topics or ["перенос встречи", "вопрос клиента о цене",
                                 "срок выполнения заказа", "обсуждение предложения"]
        args.topics = ["Работа в бизнесе — " + t for t in topics]
    elif not args.topics:
        args.topics = ["друзья", "транспорт", "еда", "увлечения"]
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    client = runner.Runner(out, {"config": CONFIG})
    with ThreadPoolExecutor(max_workers=4) as pool:
        events = list(pool.map(lambda job: scene(client, job, args.business), enumerate(args.topics, 1)))
    pack = validate(events, args.business)
    runner.save(out / "simulation.json", engine(support.ROOT, "simulate", pack, runs=4))
    runner.save(out / "pack.json", pack)
    print(out / "pack.json")


if __name__ == "__main__":
    main()
