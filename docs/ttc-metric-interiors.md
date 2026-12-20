# TTC metric cabin correction

This replaces the oversized abstract bus and subway cabins with original, reference-informed browser-rendered 3D geometry. Exterior Blender files and streetcar cabin geometry are unchanged.

- 40-foot TTC-style low-floor bus: 2.39 × 11.05 × 2.36 m modeled passenger compartment; forward-facing and longitudinal red/blue individual seats, front entrance and rear exit, raised rear floor and step edging, yellow grab rails, driver partition and PRESTO reader. Exterior envelope informed by the Nova Bus LFS family.
- Subway: 2.86 × 21.55 × 2.29 m modeled passenger compartment; 66 seats in a mixed arrangement, four sliding door pairs on each side, silver handrails, route diagrams and lighting. Line 2 T1 has an end door; Line 1 Toronto Rocket has an open gangway. The common seating plan and cabin dimensions are approximations, not separate survey-accurate manufacturer plans.
- Metric seat locations drive rendering, interactions, collision bounds and avatar placement. Version 4 transit-save migration preserves the existing journey, fare and timing data and translates older cabin positions. Existing line and destination logic remains unchanged.
- Original procedural Three.js geometry, generated surface textures and the existing character model; no reference photographs or copyrighted model assets are embedded. The interiors cannot yet be described as fully photorealistic or exact replicas. Vehicles and interiors are subject to further visual/rights review.

## Verification
205 automated tests pass, including seat, door, navigation, fare and migration coverage. TypeScript and production build pass. Visual review is still outstanding: the available local Chromium launcher could not start because its executable was missing. Do not treat the automated tests as visual acceptance or actual device QA.

Before production, verify the bus and both subway cabin types in the live game, check spatial scale, camera clipping, all boarding/exiting/seat transitions, touch interaction and mobile frame rate. Confirm deployment account/branch and runtime configuration before deploying; the existing backend targets Cloudflare D1, not an established Vercel/Netlify configuration.
