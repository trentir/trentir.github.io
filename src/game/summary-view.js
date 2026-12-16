// Итоги партии · сводка жизни героя
function summary() {
  let peak = tracks[s.track][s.rank - 1] || 'Школа',
    counts = {};
  return (
    '<h2>' +
    s.name +
    ' · ' +
    s.age +
    ' лет</h2><p>' +
    o[1] +
    ' Высшая должность — ' +
    peak +
    '. ' +
    (s.partner === 2 ? 'Вы с Аней в браке ' + (s.age - 28) + ' лет. ' : '') +
    (s.child ? 'Алии сейчас ' + (s.age - 32) + '. ' : '') +
    (s.home >= 0
      ? 'В собственности квартира в городе ' + towns[s.home] + '. '
      : '') +
    'На счету ' +
    s.money +
    ' ◈.</p><p>' +
    (s.lee === 'Друг'
      ? 'Дружба с Айдаром началась с обещания спеть вместе.'
      : 'На первой ярмарке Айдар пришлось искать ещё одного певца.') +
    ' «' +
    s.study[0].str +
    '»</p>' +
    btn(
      'Прожить другую жизнь',
      'o=pick(origins.filter(a=>a!==o));start()',
      'primary',
    ) +
    '<hr><h3>Практика английского</h3><small>Результаты этой жизни · подсказки сохраняются</small>' +
    s.study
      .map((a) => {
        let k = a.key;
        counts[k] = a.bad ? 0 : (counts[k] || 0) + Number(!a.used);
        return (
          '<p><small>' +
          a.age +
          ' · ' +
          meanings[k][0] +
          ' · ' +
          (a.bad
            ? 'повторить'
            : a.used
              ? 'с подсказкой'
              : counts[k] > 1
                ? 'в разных ситуациях'
                : 'самостоятельно') +
          '</small><br>' +
          a.str +
          (a.bad ? ' → ' + a.fixed : '') +
          '</p>'
        );
      })
      .join('')
  );
}
