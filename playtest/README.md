# Northbound Netlify playtest

This branch is a standalone Vite SPA using the existing game UI, 3D assets, and single-player simulation engine. The Cloudflare-worker/D1 build and its original branch are not migrated. This preview intentionally disables shared-city multiplayer and does not import signed-in or cloud saves. Progress is stored in the current browser's localStorage under an isolated playtest key; clearing site data removes it. Concurrent command requests use Web Locks where supported and revision checks.

Run `pnpm run build:playtest`; publish `dist/playtest` to Netlify. The Netlify configuration uses Node 24 and a noindex directive. Test `node --test tests/playtest-local-save.test.cjs` for start, reload, command persistence, rejected actions, stale save revisions and storage failures.

The latest TTC geometry is included. Visual and device QA is still necessary; this is a playtest build rather than a production replacement.
