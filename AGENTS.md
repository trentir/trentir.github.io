# Languagochi

This directory is an independent application repository. Run package commands here, and verify the current Git root and remote before committing or pushing.

## Product scope

- Preserve the Russian solo simulation, English learning scenes, and browser saves.
- All player features stay free. Do not add payments or paid feature gates.
- This source distribution has no analytics, behavioral event collection, advertising, referral attribution, or site-verification integrations. Do not add them without an explicit user request.
- Two-player rooms, voice, and AI character interviews are unavailable in Languagochi.
- Preserve the dataset, map, icon, and provider attribution in the third-party notices. The public text endpoint is served from the root Markdown notice.

## Development

- Use the pnpm version pinned in `package.json`.
- For substantive code changes, run `pnpm typecheck`, `pnpm test`, and `pnpm build`.
- Check local routing with `node tests/routing-smoke.mjs http://127.0.0.1:3089` when relevant.
- Keep saves, credentials, local databases, generated builds, and authentication state out of Git.
- The Worker configuration retains the legacy room migration for existing deployments. Use the separate Pages build for static hosting. Do not deploy as part of routine local verification.
- Preserve concurrent changes. State separately what was tested locally and what remains unverified on devices or in production.

## Documentation

- Keep English and Simplified Chinese READMEs consistent.
