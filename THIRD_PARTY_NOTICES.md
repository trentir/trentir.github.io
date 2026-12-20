# Languagochi — лицензия и авторство

Авторы доработок Languagochi (2026)
• Михаил Гальперин
• Даниил Ковалев
• Карим Шакирзянов
• Кирилл Платонов

Команда разработала образовательные механики, генератор событий и языковой контент,
а также адаптировала интерфейс. Эти доработки распространяются по лицензии MIT.

В основе игры — 1 in 8 Billion (https://github.com/0xRe/1in8b), лицензия MIT.
Условия использования сторонних материалов приведены отдельно ниже.

MIT License

Copyright (c) 2026 Михаил Гальперин, Даниил Ковалев, Карим Шакирзянов, Кирилл Платонов (Languagochi)
Copyright (c) 2026 1in8b contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# Third-party notices

## Country data and mortality model

`src/data/countries.json` and the adapted mortality calibration in
`src/game/engine.ts` come from
[born-somewhere](https://github.com/rollroyces/born-somewhere/tree/c7cd3109456ceb22415cc9eba3f8f7cf73efa1b1)
under the following MIT license:

```text
MIT License

Copyright (c) 2026 Royce (rollroyces)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## World map

Natural Earth country geometry, public domain.
[Source](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson)
· [Terms](https://www.naturalearthdata.com/about/terms-of-use/).

## Agora logo

`public/brand/agora-logo.png` is the Agora wordmark, used to identify the voice provider.
[Source](https://www.agora.io/en/). The trademark belongs to Agora Lab, Inc.

## Sharing icons

Font Awesome Free Brands 6.5.2, copyright Fonticons, Inc., via `react-icons/fa6`.
[Source and license](https://github.com/FortAwesome/Font-Awesome/blob/6.5.2/LICENSE.txt)
· [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The X, Threads, Facebook, WhatsApp, Telegram, Reddit, LINE and VK SVG paths are unchanged.

Package dependencies retain the license notices supplied with their packages.
