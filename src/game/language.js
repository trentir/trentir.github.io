// Значения английских реплик и подсказки внутри презентации
const russianLesson = !!window.frameElement;
const meanings = {
  promise: ['Promise', '2', 'Will shows a decision or a promise.'],
  maybe: ['Not sure', '2', 'Might means yes is possible, but not certain.'],
  refusal: ['No', '2', 'Won’t means will not.'],
  past: ['Finished', '0', 'It happened before now.'],
  now: ['In progress', '1', 'It is happening now.'],
  done: ['Result now', '01', 'It happened before. The result matters now.'],
  can: ['Ability or offer', '1', 'Can shows what is possible.'],
};
const ruHints = {
  'A vet is a doctor for animals.': 'Ветеринар — врач, который лечит животных.',
  'Found is the past form of find.': 'Found — прошедшая форма глагола find.',
  'Making is the -ing form of make.':
    'Making — форма глагола make с окончанием -ing.',
  'Might means maybe, not a promise.':
    'Might означает возможность, а не обещание.',
  'Have plus kept tells about a result now.':
    'Have + kept показывает результат, важный сейчас.',
  'Can shows that you are able to do something.':
    'Can показывает, что вы можете что-то сделать.',
  'Returning is happening now.':
    'Returning показывает действие, которое происходит сейчас.',
  'Shared is the past form of share.':
    'Shared — прошедшая форма глагола share.',
  'Hide means put something where it is hard to see.':
    'Hide означает спрятать что-то так, чтобы это было трудно заметить.',
  'Might shows that something is possible.':
    'Might показывает, что что-то возможно.',
  'Have saved means the letter is still here.':
    'Have saved показывает, что письмо сохранилось и всё ещё у вас.',
  'Bring means take something to a place.':
    'Bring означает принести что-то в определённое место.',
  'Send means make a letter go to someone.':
    'Send означает отправить письмо кому-то.',
  'Following means going after a path or person.':
    'Following означает идти по маршруту или за человеком.',
  'Returned is the past form of return.':
    'Returned — прошедшая форма глагола return.',
  'Still means something is true now and was true before.':
    'Still означает, что состояние началось раньше и продолжается сейчас.',
  'Set up means get something ready to use.':
    'Set up означает подготовить что-то к использованию.',
};
const ruRules = {
  'Use will + verb. No to or -s.':
    'После will используйте глагол без to и окончания -s.',
  'Use the past form for a finished action.':
    'Для завершённого действия используйте прошедшую форму глагола.',
  'Use am + a verb ending in -ing.':
    'Для действия, которое происходит сейчас, используйте am + глагол с окончанием -ing.',
  'Use might + verb without to.': 'После might используйте глагол без to.',
  'Use have + the past participle.':
    'После have используйте третью форму глагола.',
  'Use can + verb without to.': 'После can используйте глагол без to.',
  'Use returned for a finished action.':
    'Для завершённого действия используйте returned.',
  'Use am + a verb ending in -ing.':
    'Для действия, которое происходит сейчас, используйте am + глагол с окончанием -ing.',
};
function localizedHint(value) {
  return ruHints[value] || value;
}
function localizedRule(value) {
  return ruRules[value] || value;
}

if (russianLesson) {
  Object.assign(meanings, {
    promise: ['Обещание', '2', 'Will показывает решение или обещание.'],
    maybe: [
      'Неуверенность',
      '2',
      'Might показывает, что это возможно, но вы пока не уверены.',
    ],
    refusal: ['Отказ', '2', 'Won’t означает, что вы этого не сделаете.'],
    past: ['Завершённое действие', '0', 'Это произошло до настоящего момента.'],
    now: ['Действие сейчас', '1', 'Это происходит сейчас.'],
    done: [
      'Результат сейчас',
      '01',
      'Действие произошло раньше, но важен его результат сейчас.',
    ],
    can: [
      'Возможность или предложение',
      '1',
      'Can показывает, что это возможно.',
    ],
  });
  Object.assign(events[0], {
    context:
      'На школьной ярмарке Айдар боится выступать один и зовёт тебя спеть с ним сегодня вечером.',
    hint: 'Первый вариант звучит уверенно, а второй показывает, что ты ещё не решил.',
    rule: 'После will используется глагол без to и окончания -s.',
    compare:
      '<div lang="en"><b>I will sing with you tonight, no problem.</b></div><div>Ты подтверждаешь, что выступишь с Айдаром.</div><div lang="en" style="margin-top:8px"><b>I might have some time tonight, but I’m not sure.</b></div><div>Ты пока не обещаешь выступить, и Айдар может позвать кого-то ещё.</div>',
    help: 'Если ты соглашаешься, Айдар рассчитывает на тебя. Если ты ещё не решил, он может позвать Тимура.',
    rule: 'После модального глагола ставь глагол в начальной форме без частицы <span lang="en">to</span>.',
  });
  events[0].choices[0][3] = 'Давай!';
  events[0].choices[1][3] = 'Тогда спрошу ещё у Тимура.';
  events[0].choices[2][3] = events[0].choices[0][3];
  meanings.promise = [
    'Решение или обещание',
    '2',
    'Ты говоришь, что выступишь вместе с Айдаром.',
  ];
  meanings.maybe = [
    'Неуверенность',
    '2',
    'Ты допускаешь, что выступишь, но пока не обещаешь.',
  ];
}

const tenseLabels = {
  past: 'Прошедшее простое',
  now: 'Настоящее длительное',
  habit: 'Настоящее простое',
  arranged: 'Договорённость на будущее',
  done: 'Настоящее совершённое',
};
Object.assign(meanings, {
  habit: ['Привычка', '1', 'Действие повторяется регулярно.'],
  arranged: ['Договорённость', '2', 'План уже согласован.'],
  quantity: ['Количество', '1', 'Milk — неисчисляемое слово.'],
  question: ['Вопрос', '1', 'С you вопрос начинается с Do you.'],
  obligation: [
    'Обязанность',
    '2',
    'Have to означает, что присутствие обязательно.',
  ],
});
