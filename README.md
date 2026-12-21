# Languagochi

Languagochi is a solo browser life simulator. New lives start in a Russian region. As the character grows up, you make decisions about school, work, and relationships and practice English through scenes with dialogue, choices, and translations. The interface is in Russian. Solo progress is stored in the browser.

## Run locally

Use Node.js 22.13 or newer and the pnpm version pinned in `package.json`.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open [the game](http://127.0.0.1:3089/).

## Build for GitHub Pages

```sh
corepack pnpm build:pages
corepack pnpm preview:pages
```

Open [the static build](http://127.0.0.1:3090/languagochi-webapp/). The preview serves the generated `dist-pages/` directory on the same path as the GitHub project site. The preview uses a different origin from the dev server, so it has separate browser saves.

Publish the contents of `dist-pages/` as the Pages artifact, or put them at the root of a publishing branch and select that branch in the repository's Pages settings. Include `.nojekyll`. If the repository name changes, update `base` in [vite.pages.config.ts](vite.pages.config.ts) and rebuild. The static build needs no Worker or API credentials.

## Content and credits

The [content planner](planner/README.md) covers generation, validation, and previews. The [research notes](docs/research/1in8b-life/README.md) describe the separate design reference. Languagochi builds on the original [1in8b](https://github.com/0xRe/1in8b) simulation.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [简体中文](README_CN.md)
