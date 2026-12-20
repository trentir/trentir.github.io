import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Exercise the solo home component and server boundary; only the
// Cloudflare runtime and framework SSR transport are replaced for Node.
const require = createRequire(import.meta.url);
const { buildSync } = require(require.resolve('esbuild', { paths: [require.resolve('wrangler')] }));
const source = buildSync({
  stdin: { contents: `export { GameApp } from './src/components/GameApp'; export { default as server } from './src/server';`, resolveDir: process.cwd() },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', loader: { '.css': 'empty', '.md': 'text' }, define: { 'import.meta.env.PROD': 'false' },
}).outputFiles[0].text;
const loaded = { exports: {} as any };
new Function('require', 'module', 'exports', source)((name: string) => {
  if (name === 'cloudflare:workers') return { env: {}, DurableObject: class {} };
  if (name === '@tanstack/react-start/server-entry') return { fetch: async () => new Response('', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) };
  return require(name);
}, loaded, loaded.exports);
const { GameApp, server } = loaded.exports;

test('solo home offers practice without language, sharing or multiplayer controls', () => {
  const html = renderToStaticMarkup(createElement(GameApp, { locale: 'ru' }));
  assert.match(html, /Languagochi/);
  assert.match(html, /Учи английский, пока твой герой строит свою жизнь/);
  assert.match(html, /Начать новую жизнь/);
  assert.match(html, /Тематические наборы/);
  assert.doesNotMatch(html, /Для лиц старше 15 лет|Решения меняются сразу|Сейчас в игре/);
  assert.doesNotMatch(html, /duo-entry|footer-languages|world-explore|weightMode|ShareDestinations/);
});

test('multiplayer and shared cards are inaccessible in the solo build', async () => {
  for (const path of ['/together', '/together/', '/ru/together/?room=private',
    '/api/duo/rooms', '/card/old-life.png']) {
    const response = await server.fetch(new Request(`https://example.test${path}`));
    assert.equal(response.status, 404, path);
    assert.doesNotMatch(await response.text(), /private/);
  }
});

test('removed community, presence and feedback APIs return 404 without a database', async () => {
  for (const path of ['/api/presence', '/api/feedback', '/api/memorials']) {
    for (const method of ['GET', 'POST']) {
      const response = await server.fetch(new Request(`https://example.test${path}`, { method }));
      assert.equal(response.status, 404);
    }
  }
});
