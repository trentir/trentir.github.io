// Карточка языковой сцены · реплика, блоки ответа и подсказки
function exercise() {
  let cs = scene.choices,
    keys = [...new Set(cs.map((a) => a[0]))],
    piece = cs[answer],
    key = piece ? piece[2] : first && cs.find((a) => a[0] === first)[2],
    m = meanings[key];
  let suffix = cs.map((a, i) =>
    a[0] === first
      ? btn(a[1], 'answer=' + i + ';draw()', answer === i ? 'sel' : '')
      : '',
  );
  if (s.age % 3 === 0) suffix.reverse();
  return (
    '<small>' +
    s.age +
    ' лет · ' +
    (scene.speaker || 'Айдар') +
    '</small><p>' +
    scene.context +
    '</p><div class="quote">' +
    scene.line +
    '</div><small>Собери ответ · меняй блоки до отправки</small><div class="actions">' +
    keys
      .map((k) =>
        btn(
          k,
          'choose(' + cs.findIndex((a) => a[0] === k) + ')',
          first === k ? 'sel' : '',
        ),
      )
      .join('') +
    '</div><div class="actions">' +
    suffix.join('') +
    '</div><div class="draft"><b>' +
    (first || '…') +
    ' ' +
    (piece ? piece[1] : '…') +
    '</b><div class="axis' +
    (key === 'done' ? ' axis-perfect' : '') +
    '">' +
    (russianLesson || s.level === 'A1'
      ? ['Прошлое', 'Настоящее', 'Будущее']
      : ['Past', 'Now', 'Future']
    )
      .map(
        (a, i) =>
          '<span class="' +
          (key !== 'done' && m && m[1].includes(i) ? 'on' : '') +
          '">' +
          a +
          '</span>',
      )
      .join('') +
    (key === 'done'
      ? '<span class="perfect-range">Present Perfect</span>'
      : '') +
    '</div>' +
    (m
      ? '<b>' +
        (s.level === 'A1' && tenseLabels[key] ? tenseLabels[key] + ' · ' : '') +
        m[0] +
        '</b> · ' +
        m[2]
      : russianLesson
        ? 'Выбери начало фразы.'
        : 'Pick a starting block.') +
    '</div><div class="row">' +
    btn('Ответить →', 'send()', 'primary', !piece) +
    '</div><div class="actions help">' +
    (russianLesson ? ['Подсказка', 'Сравнить'] : ['Clue', 'Compare'])
      .map((x, i) =>
        btn(
          x +
            (i && !meta.keys[events.indexOf(scene) + '-' + i]
              ? ' · ' + i + ' ★'
              : ''),
          'aid(' + i + ')',
          '',
          i > meta.coins && !meta.keys[events.indexOf(scene) + '-' + i],
        ),
      )
      .join('') +
    '</div>' +
    (opened ? '<div class="tip">' + opened + '</div>' : '')
  );
}
