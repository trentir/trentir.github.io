// Стартовый экран · выбор героя и начало партии
function start() {
  clearTimeout(timer);
  rev++;
  mode = 'start';
  balance();
  root.innerHTML =
    '<div class="hero"><section><small>LANGUAGOCHI　 /　 ENGLISH</small><h1>Одна жизнь. Твой выбор.</h1><p>От школьной сцены до собственного дела. Знакомься, строй карьеру и решай, что сказать близким на английском.</p></section>' +
    art(o[2]) +
    '</div><div class="start"><div class="box"><small>2004　·　' +
    towns[o[2]] +
    '</small><h2>Начало истории</h2><p>' +
    o[1] +
    '</p>Накопления семьи на твоё будущее · ' +
    o[3] +
    ' ◈</div><div class="box"><label>Имя героя<input id="name" maxlength="24" value="' +
    o[0] +
    '"></label><div class="actions">' +
    btn('Начать жизнь →', 'begin()', 'primary') +
    btn('Другая судьба', 'o=pick(origins.filter(x=>x!==o));start()') +
    '</div><small>Лента идёт сама. На выбор времени сколько угодно. Звёзды ★ открывают сравнения' +
    (durable ? ' навсегда в этом браузере.' : ' до закрытия страницы.') +
    '</small></div></div>';
  window.scrollTo(0, 0);
}
