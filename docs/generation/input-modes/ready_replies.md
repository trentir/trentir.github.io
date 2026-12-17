# Готовые реплики — ready_replies

Цель — распознавание значения грамматической конструкции и выбор того, что сказать. Подходит для быстрых диалогов и смысловых развилок.

## Инструкция для генерации

```xml
<input_mode id="ready_replies">
Создай список коротких полных реплик на английском.
Каждая реплика должна быть естественным ответом собеседнику
в заданной ситуации.
Рекомендуемый объём — 2–4 варианта.
При смысловом выборе дай грамматически корректную реплику
для каждого доступного намерения. Если включаешь ошибочную форму,
она должна проверять целевое правило и иметь понятный смысл.
Для каждого элемента options создай ровно один ответ с selection
из одного ID. Выбор целой реплики сразу её отправляет.
</input_mode>
```

## Структура

Схема [ready_replies.schema.json](ready_replies.schema.json). `input.options[]` содержит ID и полный текст реплики `text_en`, включая пунктуацию. Игрок видит только text_en.

Фрагмент learning. Собеседник спрашивает «Will you bring a kite?». Выборы `promise_kite` и `maybe_kite` существуют в событии.

```json
{
  "input_mode": "ready_replies",
  "input": {
    "options": [
      {"id": "promise", "text_en": "I will bring a kite."},
      {"id": "maybe", "text_en": "I might bring a kite."},
      {"id": "promise_error", "text_en": "I will brings a kite."}
    ]
  },
  "answers": [
    {"id": "a1", "selection": ["promise"], "resolution": "correct", "choice_id": "promise_kite"},
    {"id": "a2", "selection": ["maybe"], "resolution": "correct", "choice_id": "maybe_kite"},
    {"id": "a3", "selection": ["promise_error"], "resolution": "form_error", "choice_id": "promise_kite", "correction_en": "I will bring a kite.", "explanation_ru": "После will глагол употребляется без окончания -s."}
  ]
}
```

Проверка формата — один ответ на каждый ID, отсутствуют лишние ответы. Для meaning_choice разный смысл корректных вариантов должен вести к различимым исходам. В form_practice допустимы варианты формы с одним намерением.
