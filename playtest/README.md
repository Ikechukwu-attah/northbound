# Northbound Netlify playtest

This branch is a standalone Vite SPA using the existing game UI, 3D assets, and single-player simulation engine. The Cloudflare-worker/D1 build and its original branch are not migrated. This preview intentionally disables shared-city multiplayer and does not import signed-in or cloud saves. Progress is stored in the current browser's localStorage under an isolated playtest key; clearing site data removes it. Concurrent command requests use Web Locks where supported and revision checks.

Run `pnpm run build:playtest`; publish `dist/playtest` to Netlify. The Netlify configuration uses Node 24 and a noindex directive. Test `node --test tests/playtest-local-save.test.cjs` for start, reload, command persistence, rejected actions, stale save revisions and storage failures.

The latest TTC geometry is included. Visual and device QA is still necessary; this is a playtest build rather than a production replacement.

## Mapped streets as the default

The onboarding view now loads municipal Queen & Spadina meshes at street level. Supported local starts and arrivals use actual mapped pedestrian gateways automatically; older local saves receive a one-time visual migration at a valid existing gateway with their previous position, money and clock retained. Returning from a mapped doorway deliberately enters a citywide travel map. This avoids displaying the old miniature city as if it were the realistic map. Routes outside the ten sampled areas remain compressed simulation routes, shown on an overview rather than falsely rendered as exact 3D streets. Not every address is accessible; mapped building interiors remain fictional.

The rebuilt Blender Flexity-inspired exterior uses approximately 30.186 m × 2.54 m proportions, five unequal body sections, a single front cab, door/window detailing and route-specific digital displays. The road-centreline source and named route corridors inform approximate double tracks and catenary; the vehicle poses align to inferred track centres without overlaps. These are simulated representative streetcars, not live vehicle locations. Engineering and visual reference: https://www.toronto.ca/ext/digital_comm/pdfs/engineering-construction-services/J1-Transportation-Report-v2.pdf (TTC Vehicle Engineering dimensions); https://www.ttc.ca/riding-the-ttc/TTC-Green-Initiatives (TTC streetcar photo).

## Street-level camera and moving traffic
The neighbourhood explorer and welcome scene no longer support aerial/orbit, camera pan or zoom. The welcome camera is fixed; street exploration permits only bounded in-place look, while validated walking translates the player-follow camera. Source geometry below street elevation is clipped to the ground surface; the terrain extends beyond the view frustum.
The street renderer runs continuously so simulated cars, buses on supported bus corridors and TTC streetcars move even while the player stands still. Connected same-name source road segments define approximate right-hand lanes; streetcars use inferred track corridors. Traffic is decorative, not live TTC positions or a complete intersection/traffic-signal simulation. Vehicles exit and recycle at sampled corridor ends. The 2D city travel map remains separate.

## Continuous outdoor movement
Hold WASD or arrow keys to walk continuously, or tap clear ground to move directly towards it. Touch devices have a directional pad. Green rings are entrance interaction markers only. Free walking is available throughout each loaded map's geographic bounds; conservative municipal building bounds prevent walking through walls and the camera follows at street level. Exact positions are saved locally, and walking distance advances the game clock. Automatic doorway paths remain available from clear space connected to the pedestrian graph. Terrain, street furniture and decorative traffic are not complete physics simulations; vehicles do not have physical collision. The citywide map links the ten sampled areas.
