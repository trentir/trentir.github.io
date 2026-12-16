// Панорама города
function art(city = 0) {
  let houses = '';
  for (let i = 0; i < 20; i++) {
    let x = i * 55 - 24,
      y = 122 - ((i * 37) % 55) - city * 20;
    houses +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ')"><rect width="51" height="120" fill="' +
      ['#f5c27b', '#fff5d5', '#e99169', '#ffe4ab'][i % 4] +
      '"/><path d="M-4 0L25 -23L55 0Z" fill="' +
      (i % 3 ? '#ae5844' : '#28665f') +
      '"/>' +
      [8, 29, 50, 71]
        .map(
          (n) =>
            '<path stroke="#46746b" stroke-width="9" d="M13 ' +
            n +
            'v12M36 ' +
            n +
            'v12"/>',
        )
        .join('') +
      '</g>';
  }
  return (
    '<svg viewBox="0 0 990 200" aria-hidden="true"><circle cx="786" cy="67" r="63" fill="#ffb452"/><path fill="#8fc2aa" d="M0 75Q170 0 410 100T990 54V200H0"/>' +
    houses +
    '<path fill="#2a705d" d="M0 132Q200 95 450 146T990 104V200H0"/><path fill="#78b8b6" d="M0 173Q330 139 550 171T990 152V200H0"/><path fill="#fff4d4" d="M685 160h65l-10 10h-44zm30-48v44h-29zm5 11v33h22z"/><path fill="none" stroke="#246054" stroke-width="3" d="M512 30q10-2 15 7q4-10 16-11m30-13q8 0 12 6q6-8 12-8"/></svg>'
  );
}
