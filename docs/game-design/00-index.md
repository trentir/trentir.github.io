# Languagochi

[Прототип, сборка и тесты](../../README.md) · [Генерация](../generation/00-index.md) · [Календарь и ограничения пакетов](../architecture/04-runtime-capabilities.md)

В игре есть базовая биография и дополнительный пакет «Звуки города». Правила базовой жизни задаёт [движок](../../src/life/engine.js), пакеты исполняет [адаптер](../../src/life/packages.js).

## Данные для генератора

Сборщик читает таблицы и фрагменты между HTML-комментариями. Допустимые операции определяют [схема](../generation/planner_v1.schema.json) и [реестр](../generation/entities.json).

- [Состояние](01-state.md), [мир](02-world-russia.md), [учёба и работа](03-careers.md), [имущество](04-property.md), [отношения](05-relationships.md)
- [Эффекты и цепочки](06-events-contract.md), [уровни](07-language-variants.md), [учебные задачи](08-learning-examples.md), [банк](09-learning-example-bank.json)
