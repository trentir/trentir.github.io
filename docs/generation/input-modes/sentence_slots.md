# Предложение из слотов — sentence_slots

Цель — выразить мысль, меняя несколько явно обозначенных частей одного предложения. Подходит для выбора модальности, объекта, времени, адресата, формы глагола и их сочетаний.

## Инструкция для генерации

```xml
<input_mode id="sentence_slots">
Создай шаблон предложения с именованными маркерами {slot_id}.
В каждом слоте предложи собственный небольшой набор элементов.
Рекомендуется 2–3 слота с 2–3 элементами в каждом на A1–A2.
Отдели части, которые действительно нужны для учебной цели.
Игрок видит все места выбора одновременно и может изменить любое
до отправки. Слоты располагаются в порядке появления в шаблоне.
Для каждого естественного полного сочетания укажи answers.selection
как массив ID выбранных элементов в порядке слотов.
Отдельно разметь предусмотренные ошибки и неоднозначные реплики.
Сохраняй смысл исправляемых реплик. В готовых комбинациях используй
одно намерение для одного конкретного игрового действия.
</input_mode>
```

## Структура

Схема [sentence_slots.schema.json](sentence_slots.schema.json). В `input.template_en` каждый маркер соответствует одному `input.slots[].id` и встречается ровно один раз. Список slots упорядочен по шаблону. ID элементов уникальны в пределах input. Каждый слот имеет минимум два варианта.

Фрагмент learning. Друг спрашивает «Will you bring something to the picnic?». В игровом событии четыре намерения, определённые обещанием или возможностью и выбранным предметом.

```json
{
  "input_mode": "sentence_slots",
  "input": {
    "template_en": "I {modal} {action}.",
    "slots": [
      {
        "id": "modal",
        "options": [
          {"id": "will", "text_en": "will"},
          {"id": "might", "text_en": "might"}
        ]
      },
      {
        "id": "action",
        "options": [
          {"id": "kite", "text_en": "bring a kite"},
          {"id": "game", "text_en": "bring a board game"},
          {"id": "kite_error", "text_en": "brings a kite"}
        ]
      }
    ]
  },
  "answers": [
    {"id": "a1", "selection": ["will", "kite"], "resolution": "correct", "choice_id": "promise_kite"},
    {"id": "a2", "selection": ["might", "kite"], "resolution": "correct", "choice_id": "maybe_kite"},
    {"id": "a3", "selection": ["will", "game"], "resolution": "correct", "choice_id": "promise_game"},
    {"id": "a4", "selection": ["might", "game"], "resolution": "correct", "choice_id": "maybe_game"},
    {"id": "a5", "selection": ["will", "kite_error"], "resolution": "form_error", "choice_id": "promise_kite", "correction_en": "I will bring a kite.", "explanation_ru": "После will глагол употребляется без окончания -s."},
    {"id": "a6", "selection": ["might", "kite_error"], "resolution": "form_error", "choice_id": "maybe_kite", "correction_en": "I might bring a kite.", "explanation_ru": "После might глагол употребляется без окончания -s."}
  ]
}
```

Проверка формата — перечислить декартово произведение наборов слотов. Каждая размеченная сборка должна содержать один вариант каждого слота. Отсутствие разметки у естественной полной реплики — замечание к генерации. Для неразмеченной сборки применяется общее поведение редактора.
