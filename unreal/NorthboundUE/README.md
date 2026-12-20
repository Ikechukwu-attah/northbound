# Northbound UE5 Toronto native prototype

Separate, additive **source-only** Unreal Engine 5.7 C++ project. The existing browser game remains the authoritative single-player game; this is a visual and locomotion prototype, not a replacement release or a new entitlement system. No browser gameplay API, state, banking, time, challenge, transport or save data is modified.

## What is real and what is authored

* Ten municipal map samples: 2,492 original building records, 1,067 named road/rail/path segments. Source meshes preserve the prior bounded simplification and 5 cm source quantization. UE conversion uses centimetres, X east, Y south, Z up. Building triangle ranges are preserved in the runtime JSON.
* Source surfaces are municipal massing, **not a facade scan**. Flat terrain, generic brick/concrete/roof surface assignment, estimated road widths and inferred curb/entrance geometry. Road ribbons include non-road segments; visualization, not verified driving routes.
* Runtime C++ geometry batches by 100 m cell and material, defines complex building collision and separate ground, reads named streets, tree data and mapped entrances. No World Partition, Nanite, terrain survey, traffic or reliable all-district navigation yet.
* Seven existing authored room layouts are exported directly from the browser TS source. The pilot instantiates office, bank, cafe and residential modules at mapped destinations, isolated from the exterior. Enter/exit using E within 1.8 m; exit returns to the same mapped entrance. The housing selection is a pilot, not account-authorized housing. Private property and tenant identities, surveyed doors and actual floor plans are **not** represented.
* Offices retain matte white laminate, light grey cabinetry, monitors and chairs. Four textured MakeHuman-derived characters are staged with rigs and animation; the editor script imports them, and the pilot places fictional bystanders (idle clip if successfully imported). The player uses a first-person walking camera; not full character-animation integration.
* Unreal materials use existing photo-derived CC0 maps with normal and roughness channels where available. UE scene config enables Lumen and virtual shadows. Dynamic procedural geometry does not provide Nanite or baked mesh distance fields; lighting/reflection fidelity and frame rates need UE inspection. Not a claim of photorealism.

## Install and generate on a capable development machine

1. Install Unreal Engine 5.7 through Epic Games Launcher, the supported C++ build toolchain (Visual Studio 2022 with Game Development with C++ and Windows SDK on Windows), Blender 4.3+, Python 3.10+, Node.js and repository dependencies (pnpm install). No paid packs/API keys needed for this source pilot. See [Epic hardware specifications](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine).
2. From repo root:
   - python unreal/NorthboundUE/Tools/prepare_data.py
   - blender -b -t 4 -P unreal/NorthboundUE/Tools/export_blender.py
   - Optional --area bloor-yonge --area kensington for small pilot data. Clear staged/generated data before changing to a clean subset.
3. Open unreal/NorthboundUE/NorthboundUE.uproject, allow module compilation if prompted, and enable editor Python and Editor Scripting Utilities if needed. Generate C++ project files or use UnrealBuildTool if compilation is not automatic.
4. In the editor Python console, execute Tools/import_unreal.py (use your absolute path): exec(open(r"C:/path/to/northbound/unreal/NorthboundUE/Tools/import_unreal.py", encoding="utf-8").read())
   The script creates material and FBX assets, the lighting level /Game/Maps/Toronto, and a runtime catalog. Inspect every import, review editor logs, and save. Re-import is supported; the map generator does not overwrite an existing map.
5. Open the Toronto level and Play in Editor; alternatively run the built editor in game mode with -game -NorthboundArea=bloor-yonge. Default Bloor–Yonge includes office and bank entry. Test Kensington with -NorthboundArea=kensington in a separate session. Valid identifiers are in the staged manifest. WASD + mouse, Space jump, E near an entrance (or interior exit). No existing user account or progress loaded.
6. Package only after editor acceptance. Config stages Toronto JSON as NonUFS and cooks imported assets. Generated directories ignored intentionally.

## Data and art ledger

Contains information licensed under the **Open Government Licence – Toronto**. See [prior source attribution and constraints](../../docs/real-toronto-migration.md).

| Assets | License / provenance | Current fidelity |
|---|---|---|
| [City 3D Massing](https://open.toronto.ca/dataset/3d-massing/), [City Centreline](https://open.toronto.ca/dataset/toronto-centreline-tcl/), [Sidewalk Inventory](https://open.toronto.ca/dataset/sidewalk-inventory/), [tree points](https://gis.toronto.ca/arcgis/rest/services/cot_geospatial3/FeatureServer/10) | OGL Toronto, derived geometry | municipal masses, positions and names, inferred path/door |
| Photograph-derived material maps, sofa and dining chair | [Poly Haven CC0](https://polyhaven.com/license); sources listed in prior attribution | generic photographic finishes, not specific buildings |
| Original furniture, street props and office models | project-created Blender assets | authored modeled fit-outs |
| Character models | [MakeHuman system assets CC0](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), project-authored rigged animation | fictional actors, not scans |
| Engine | [Epic documentation](https://dev.epicgames.com/documentation/en-us/unreal-engine/) | Unreal terms apply; no engine redistribution here |

Future facade surveys: obtain geotagged commissioned or explicitly commercially reusable facade photos for each priority building, measured elevations, permissions for interiors and a per-image license ledger. A public web listing, Google Maps/Street View image or photo-based map tile is not automatically licensed for game redistribution. No such data was extracted in this branch. For later assets, Fab licensing must be checked at acquisition with entitlement records. No new paid purchase made.

## Acceptance gate and migration

- Compile C++ with UE5.7; run the Python editor importer and compare asset count/material assignments. Verify normal-map texture uses non-sRGB Normal Map compression; inspect scale, axis, lights, walls and ceilings.
- Play every area. Validate collision, safe spawn, source location and road naming; eye height, door approach and interior exit returning to the exact entrance. Exercise white desks, house variants, NPC skin, hair, motion, day/night, weather, GPU/VRAM and frame pacing. Capture real game screenshots. Fix defects before release.
- Bake municipal geometry into streamed World Partition cells with mesh distance fields and Nanite where applicable; terrain from licensed elevation/orthophotos, calibrated roads/sidewalks, facade surveys, detailed windows, furniture, accessible routes, weather and traffic.
- Preserve authoritative career, housing, banking, transport, time and challenge rules. Extract a stable local domain boundary from current TS code; port via deterministic game-state/action fixtures with identical validations and reversible save migration. Until then UE is a separate offline preview with no economy rewards or access to production accounts. Do not retire the existing browser game until regression tests and visual gates pass.

## Verification in the source-building workspace

* All ten municipal area payloads reconstructed, verified triangle/index integrity, record counts, road counts and navigation door references. Seven existing layouts exported using repository TypeScript compiler. 24 FBX exports made with Blender 4.3.2, including four rigged human variants. Round-trip sampled office desk, sofa, tree and human FBX in Blender; material/mesh records inspected.
* Python source parsed, project JSON parsed. **Unreal Editor, C++ engine headers and a verified suitable GPU were unavailable**, so no native compile, level import, Play in Editor, render or native screenshots have been attempted. C++ and editor API integration remain unverified; errors may require fixes on first launch. Generated Unreal binaries not included.
