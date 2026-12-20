import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://127.0.0.1:3089";
const get = (path) => fetch(new URL(path, origin), { redirect: "manual" });
const root = await get("/");
assert.equal(root.status, 200);
const html = await root.text();
assert.match(html, /<html[^>]*lang="ru"/);
assert.match(html, /<title>Languagochi<\/title>/);
assert.doesNotMatch(html, /footer-languages|duo-entry|world-explore/);
for (const path of ["/en", "/en/", "/ru/", "/de/?born=JPN&life=abc"]) {
  const response = await get(path);
  assert.equal(response.status, 302, path);
  assert.equal(new URL(response.headers.get("location"), origin).href, new URL("/", origin).href);
}
for (const path of ["/together/", "/ru/together/", "/api/duo/rooms", "/card/old-life.png"]) {
  assert.equal((await get(path)).status, 404, path);
}
const sitemap = await (await get("/sitemap.xml")).text();
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]), [new URL("/", origin).href]);
assert.equal((await (await get("/manifest.webmanifest")).json()).name, "Languagochi");
assert.equal((await get("/THIRD_PARTY_NOTICES.txt")).status, 200);
console.log("Solo root, locale redirects, disabled features, sitemap, manifest and notices passed.");
