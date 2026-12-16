// Сбор ответа, покупка подсказок и последствия выбора
function aid(i) {
  let key = events.indexOf(scene) + '-' + i,
    price = meta.keys[key] ? 0 : i;
  if (price > meta.coins || mode !== 'scene') return;
  meta.coins -= price;
  meta.keys[key] = true;
  save();
  used = true;
  opened = [
    russianLesson ? localizedHint(scene.hint) : scene.hint,
    scene.compare,
    scene.help,
  ][i];
  draw();
}
function choose(i) {
  first = scene.choices[i][0];
  answer = -1;
  draw();
}
function send() {
  if (mode !== 'scene' || answer < 0) return;
  let c = scene.choices[answer],
    key = c[2],
    str = c[0] + ' ' + c[1],
    bad = answer === (scene.errorChoice ?? 2),
    fixed = scene.choices[0].slice(0, 2).join(' ');
  let repeat =
    !used &&
    !bad &&
    s.study.some((a) => a.key === key && a.used) &&
    !s.seen['repeat' + key];
  if (repeat) {
    reward();
    s.seen['repeat' + key] = true;
  }
  if (s.age === 29) s.art = key === 'past';
  scene.effects?.[answer]?.(s);
  if (s.age === 8) s.lee = key === 'promise' ? 'Друг' : 'Знакомый';
  s.study.push({ key, str, used, bad, age: s.age, fixed });
  note(
    str,
    '<div class="response"><b>' +
      (scene.speaker || 'Айдар') +
      ' · </b>' +
      c[3] +
      '</div><div class="consequence">' +
      c[4] +
      '</div>' +
      (bad
        ? '<div class="tip">' +
          (russianLesson ? 'Попробуй так' : 'Try this instead') +
          '<b>' +
          fixed +
          '</b>' +
          (russianLesson ? localizedRule(scene.rule) : scene.rule) +
          '</div>'
        : '') +
      (repeat
        ? '<div class="pill">Самостоятельное повторение · +1 ★</div>'
        : ''),
    'Диалог',
  );
  showResult();
}
