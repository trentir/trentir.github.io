// Общий интерфейс · кнопки, статус героя и лента событий
function btn(text, code, cls = '', off = false) {
  return (
    '<button class="' +
    cls +
    '" ' +
    (off ? 'disabled' : '') +
    ' onclick="if(rev===' +
    rev +
    '){' +
    code +
    '}">' +
    text +
    '</button>'
  );
}
function balance() {
  wallet.innerHTML =
    '<span class="pill" title="Звёзды для подсказок">★ ' +
    meta.coins +
    '</span>';
}
function person(n, t, c) {
  return (
    '<div class="person"><span class="avatar">' +
    n[0] +
    '</span><div><b>' +
    n +
    ' · ' +
    t +
    '</b><br><small>' +
    c +
    '</small></div></div>'
  );
}
function resultCard(entry) {
  return (
    '<div class="choice-result"><small>' +
    entry.age +
    ' лет · ' +
    entry.kind +
    '</small><div class="quote" lang="en">' +
    entry.title +
    '</div>' +
    entry.text +
    '</div>'
  );
}
function draw() {
  rev++;
  balance();
  let left =
    '<aside class="' +
    (expanded ? 'open' : '') +
    '"><div class="row"><h2>' +
    s.name +
    '</h2><b>' +
    s.age +
    ' лет</b></div>' +
    art(s.city) +
    '<div class="row"><b>' +
    job() +
    '</b><b>' +
    s.money +
    ' ◈</b>' +
    btn('Статус', 'expanded=!expanded;draw()', 'mobile') +
    '</div><div class="compact">' +
    towns[s.city] +
    ' · ' +
    s.edu +
    '<hr>Карьера　' +
    s.rank +
    ' / 5<div class="meter"><div style="width:' +
    s.rank * 20 +
    '%"></div></div>Здоровье　' +
    ['', 'Слабое', 'Среднее', 'Хорошее'][s.hp] +
    '<div class="meter"><div style="width:' +
    s.hp * 33 +
    '%"></div></div><div class="row">Доход в год <b>' +
    (pay() ? '+' + pay() : '0') +
    '</b></div><div class="row">Расходы <b>' +
    (cost() ? '−' + cost() : '0') +
    '</b></div><hr>' +
    (s.age < 18
      ? 'Живёт с родителями'
      : s.home === s.city
        ? 'Своя квартира'
        : 'Платит ренту · ' + (s.city ? 300 : 150) + ' ◈ в год') +
    (s.home >= 0 && s.home !== s.city
      ? '<br>Квартира · ' + towns[s.home]
      : '') +
    (s.guitar ? '<br>Гитара' : '') +
    '</div></aside>';
  let right =
    '<aside><small>ОКРУЖЕНИЕ</small>' +
    (!s.lee
      ? '<p>Семья · ' + towns[o[2]] + '</p>'
      : person(
          'Айдар',
          s.age,
          s.lee + ' · ' + (s.leeJob || (s.age < 18 ? 'Школа' : 'Музыкант')),
        )) +
    (s.neighbors ? '<p>Знакомые соседи · сад во дворе</p>' : '') +
    Object.entries(s.relationships)
      .map(([name, value]) =>
        person(
          name,
          'Знакомая',
          value > 0
            ? 'Тёплые отношения'
            : value < 0
              ? 'Отношения напряжены'
              : 'Обычные отношения',
        ),
      )
      .join('') +
    (s.partner || s.friend
      ? person(
          'Аня',
          s.age + 1,
          s.partner === 2 ? 'В браке' : s.partner ? 'Вместе' : 'Подруга',
        )
      : '') +
    (s.child
      ? person(
          'Алия',
          s.age - 32,
          s.age < 38
            ? 'Дочь'
            : s.age < 50
              ? 'Школьница'
              : s.age < 56
                ? 'Студентка'
                : 'Режиссёр',
        )
      : '') +
    '<div class="compact"><hr><small>◈ Деньги персонажа<br>★ Звёзды для подсказок<br>+1 за этап жизни и первое самостоятельное повторение после помощи</small></div></aside>';
  let main =
    mode === 'end'
      ? summary()
      : mode === 'result'
        ? resultCard(s.log.at(-1))
        : mode === 'scene'
          ? exercise()
          : mode === 'decision'
            ? '<small>' +
              s.age +
              ' лет · Решение</small><h2>' +
              scene.title +
              '</h2><p>' +
              scene.body +
              '</p>' +
              actions
                .map(([en, ru, c], i) =>
                  btn(
                    en +
                      '<small>' +
                      ru +
                      (c
                        ? ' · ' +
                          (c > 0 ? '−' : '+') +
                          Math.abs(c) +
                          ' ◈ → ' +
                          (s.money - c) +
                          ' ◈'
                        : '') +
                      (c > s.money ? ' · не хватает ' + (c - s.money) : '') +
                      '</small>',
                    'buy(' + i + ')',
                    'choice',
                    c > s.money,
                  ),
                )
                .join('')
            : '<div class="row"><b>●　Жизнь идёт</b>' +
              (russianLesson
                ? ''
                : '<small>' + (2004 + s.age) + ' г.</small>') +
              '</div>';
  if (demoMode) {
    root.innerHTML =
      '<div class="layout"><article><div class="entry">' +
      main +
      '</div></article></div>';
    return;
  }
  renderTimeline(left, main, right);
}

// Keep the same scroll container and history while the player builds an answer.
function renderTimeline(left, main, right) {
  let timeline = root.querySelector('.timeline');
  if (!timeline) {
    root.innerHTML =
      '<div class="layout">' +
      left +
      '<article class="timeline" tabindex="0" aria-label="События жизни">' +
      '<div class="feed"></div><div class="entry"></div></article>' +
      right +
      '</div>';
    timeline = root.querySelector('.timeline');
  } else if (
    timeline.dataset.mode !== mode ||
    timeline.dataset.age !== String(s.age)
  ) {
    timeline.previousElementSibling.outerHTML = left;
    timeline.nextElementSibling.outerHTML = right;
  }
  timeline.dataset.age = s.age;

  const history = timeline.querySelector('.feed');
  const current = timeline.querySelector('.entry');
  const count = s.log.length - Number(mode === 'result');
  const changed =
    timeline.dataset.mode !== mode || count !== history.childElementCount;
  for (const item of s.log.slice(history.childElementCount, count)) {
    history.insertAdjacentHTML(
      'beforeend',
      '<div class="note"><small>' +
        item.age +
        ' лет · ' +
        item.kind +
        '</small><b>' +
        item.title +
        '</b>' +
        item.text +
        '</div>',
    );
  }
  timeline.dataset.mode = mode;
  const previousHint = current.querySelector('.tip')?.innerHTML;
  const previousHeight = current.offsetHeight;
  current.innerHTML = main;
  // A shorter result must not pull the whole history down on submit.
  current.style.minHeight = mode === 'result' ? previousHeight + 'px' : '';
  if (changed) {
    current.animate?.(
      [
        { opacity: 0.4, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: window.matchMedia?.('(prefers-reduced-motion: reduce)')
          .matches
          ? 0
          : 240,
      },
    );
  }
  // Reveal just the new entry. Long entries start at the question.
  const bottom = timeline.scrollHeight - timeline.clientHeight;
  const hint = current.querySelector('.tip');
  const revealHint =
    mode === 'scene' && hint && previousHint !== hint.innerHTML;
  const target = revealHint ? bottom : Math.min(bottom, current.offsetTop - 12);
  if (changed || timeline.scrollTop < target) {
    timeline.scrollTo?.({ top: Math.max(0, target), behavior: 'auto' });
  }
}
