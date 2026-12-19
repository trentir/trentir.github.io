# Оформление системных решений 1in8b

В каталоге ENGINE_MESSAGES найдено 61 ключей decision.*. Это инвентаризация текстов. Некоторые ключи относятся к одному решению, часть доступна лишь на старых траекториях. Возможность показа проверена в симуляциях для шести подключённых решений.

## Встроенная сцена

- `relationship` → partner, independent
- `marriage` → marry, cohabit, keepDating, breakUp
- `job` → offer, wait
- `children` → haveChild, waitChild, childfree
- `apprenticeship` → mechanic, hairdresser, keepJob
- `balance` → family, explore, health

## Следующие кандидаты. Сверить сроки, доступность и цену решения

- `business`
- `dreamJob`
- `divorce`
- `nightSchool`
- `debt`
- `returnWork`
- `opportunity`
- `relocation`
- `relationshipAgain`
- `risky`

## Нужен контекст семьи, страны или состава вариантов

- `guardianOne`
- `guardian`
- `secondWife`
- `care`
- `migration`
- `pet`
- `descendantReunion`
- `descendantUniversity`
- `descendantWedding`
- `descendantMigration`

## Нужны правила доступа, конкретный курс, должность или учебная траектория

- `universityMajor`
- `studyGraduation`
- `studyDestination`
- `studyDomestic`
- `universityRetake`
- `college`
- `militaryRetirement`
- `upperSecondary`
- `lowerSecondary`
- `lowerSecondaryBanned`
- `school`
- `academicPhd`
- `academicAfterUniversity`
- `education`
- `officerPromotion.field`
- `officerPromotion.general`
- `schoolWithdrawal.bullying`
- `schoolWithdrawal.marks`
- `schoolWithdrawal.money`
- `schoolWithdrawal.work`
- `schoolWithdrawal.exam`

## Сохранить медицинские условия, стоимость и состав доступной помощи

- `healthIcu`
- `healthNeonatal`
- `healthHospital`
- `healthClinic`
- `healthFollowup`
- `physicalAid`

## Ранние черты и увлечения. Нужен отдельный голос рассказчика

- `temperament`
- `hobby`
- `hobbyAgain`

## Свободные записи, без выбора действия

- `reflection.5`
- `reflection.15`
- `reflection.30`
- `reflection.50`
- `reflection.70`

## Формат карточки

В title, context, speaker и hint укажи русское название, обстоятельства, роль говорящего и подсказку. В context используй {name} для знакомства и {partner} для разговора о браке. В scene оставь пару en/ru только для вопроса. В vocabulary перечисли от одного до пяти выражений из диалога с переводом. Не приписывай работе отсутствующие в данных условия. Итог и характеристики определяет движок. Предпросмотр применяет те же действия к отдельной симуляции.

## Выпуск

Из корня languagochi-webapp запусти `python3 planner/decisions.py --live --out /tmp/decision-run`. Выбери новую папку. Скрипт читает действия соседнего проекта, создаёт по две сцены, валидирует их и запрашивает ревью. После правок запусти `python3 planner/decisions.py --check edited.json --out /tmp/decision-checked`. Этот режим проверяет структуру без модели.

После проверки смысла и переводов перенеси decisions.json в src/game/decision-stories.json репозитория 1in8b-research. Это встроенный каталог. Настройки обычных пакетов его не меняют. В каталоге decision-actions.json указаны действия, offer разворачивается отдельно для каждой вакансии по ID. Не добавляй выдуманные условия работы. Для marriage порядок вариантов означает встречаются / живут вместе, для children — без детей / уже есть дети. Для остальных выбор варианта зависит от seed и прошлых решений. Новые реплики для apprenticeship и balance сверь с упражнениями в DecisionReply.tsx. Проверь через `corepack pnpm exec tsx --test tests/decision-story.test.ts`.

Если текущие варианты игры расходятся с каталогом, игрок увидит исходную карточку. Перевод и предварительный выбор не вызывают makeChoice. Изменения биографии применяются после подтверждения.
