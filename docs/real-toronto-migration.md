# Northbound — real Toronto migration, stage 1

## Delivered

Seven geographically anchored samples cover 1,891 recorded municipal buildings and 731 real road segments. Each building keeps its municipal identifier, recorded height where present, and triangle range. Source 3D polygon surfaces were imported through GDAL, tessellated and simplified in Blender, with a five-centimetre coordinate quantization. No synthetic gameplay coordinate is treated as a geographic coordinate. Select **Explore real Toronto** from Settings or the map button in the game world. The viewer supports aerial/street viewpoints, named streets, and selectable building records.

This is an asset and rendering milestone, not a replacement of the existing walking map. The municipalities' massing model is illustrative, as are its simplified meshes, flattened terrain, estimated road widths and heuristic roof/facade materials. The street preview camera is not a collision-checked playable pedestrian. Each bounded sample is not a complete district. The actual facade appearance, entrances, private interiors and floor plans are not supplied by GIS. The visual quality target is realistic architectural visualization, not a claim of photographic fidelity.

### Data and attribution

Contains information licensed under the Open Government Licence – Toronto.
* [3D Massing](https://open.toronto.ca/dataset/3d-massing/) — 2026 WGS84 multipatch resource, published December 9, 2026. Geometry modified for game rendering.
* [Toronto Centreline](https://open.toronto.ca/dataset/toronto-centreline-tcl/) — road names and centerline geometry; municipal FeatureServer layer 2.
* [Open Government Licence – Toronto](https://open.toronto.ca/open-data-license/).

The data preparation inputs are the official FileGDB and centreline layer. Run `scripts/extract-toronto-massing.py` with GDAL Python bindings (see arguments in script), then `scripts/pack-toronto-blender.py` in Blender. Runtime assets are prebuilt; players need no Blender installation.

## Interiors

Existing housing tiers, cafés and banking interiors retain their original interactive layouts. A prototype office is accessible at the assigned workplace by employed developer and office-cleaning characters. Reach the workstation or supply cabinet before working; the career engine still checks documentation, time, scheduling, and attendance. Rest and bathroom interact with game time and needs; leave at the original street entrance. A reusable original Blender furniture library provides rounded upholstery, cabinetry, desks, monitors, chairs and plants in high-quality mode; the previous low-detail kit is a fallback. Layouts and furnishings are fictional and not representations of specific private interiors.

Rebuild furnishings using `blender -b -t 4 -P scripts/build-interior-furnishings.py`.

## Remaining migration

1. Establish a canonical geographic coordinate system with streamed region tiles, local metre origins and a place-ID registry. Create publicly verifiable address/entrance associations (no private interior geometry inference); preserve legacy places until they have a verified mapping.
2. Build pedestrian navigation from sidewalk/crossing and accessible route data, with real road topology, elevation, collision, and travel-time calibration. Add real transit routes and stops, validating connectivity, transfers and access. Do not replace entire route graphs until the migration tests pass.
3. Map the legacy location and saved route endpoints through stable place IDs; never convert synthetic X/Z positions directly. Land at a verified safe entrance or retain the legacy mode for unmapped places. Keep migration reversible; test old saves and all career, housing, bank, transit, time and premium challenge flows.
4. Link entrance anchors to modular homes, offices, shops, stations and other buildings. Use allowlisted licensed or original facade textures, detailed doors, balconies, windows, street furniture and environmental props. Exact private floor plans require independently supplied, authorized references; authored interiors should remain clearly fictional.
5. Stream city tiles with distance-based LOD, constrained GPU budgets, instanced props and device-specific quality. Validate street-level screenshots and navigability in browser across desktop and mobile, day/night, weather, entrance transitions and saved-game restores. Only then switch the playable world to the geographic graph.

Official building geometry and original interiors are included for every player; no paid route, wage or survival advantage.
