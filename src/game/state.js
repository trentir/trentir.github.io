// Состояние партии, стартовые профили и сохранение звёзд
const root = document.querySelector('#root'),
  wallet = document.querySelector('#wallet'),
  pick = (a) => a[Math.floor(Math.random() * a.length)],
  escapeText = (x) =>
    x
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
const origins = [
  [
    'Амир',
    'У мамы небольшая пекарня. С детства ты помогаешь у прилавка.',
    0,
    550,
  ],
  ['Руслан', 'Родители играют в оркестре. Дома всегда звучит музыка.', 1, 850],
  [
    'Марат',
    'Ты растёшь у бабушки рядом с портом. Семья живёт скромно.',
    0,
    320,
  ],
];
const towns = ['Казань', 'Набережные Челны'],
  tracks = [
    [
      'Продавец',
      'Старший продавец',
      'Управляющий',
      'Директор сети',
      'Владелец сети',
    ],
    [
      'Стажёр студии',
      'Звукотехник',
      'Звукорежиссёр',
      'Продюсер',
      'Владелец студии',
    ],
  ];
let meta = { coins: 10, keys: {} },
  durable = true;
try {
  meta = JSON.parse(localStorage.getItem('languagochi2')) || meta;
} catch {
  durable = false;
}
function save() {
  try {
    localStorage.setItem('languagochi2', JSON.stringify(meta));
  } catch {
    durable = false;
  }
}
let demoMode = false,
  s,
  mode,
  o = pick(origins),
  timer,
  rev = 0,
  scene,
  first,
  answer,
  opened,
  used,
  actions = [],
  expanded = false;
