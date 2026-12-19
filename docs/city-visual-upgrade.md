# Toronto streetscape visual upgrade

The world is a **fictional, compressed Toronto-inspired city**, not a geographic replica or a photorealistic recreation. This pass retains the existing world coordinates, route logic, TTC corridor layout, destination IDs, interaction hotspots, save format, and gameplay rules.

## Visual design

- Toronto: narrow two- and three-storey brick/masonry commercial properties, individual shopfronts, transoms, cornices, rooftop equipment, modern glass office and condo towers.
- North York: glass-and-concrete mixed-use towers, balcony bands and podiums; lower-rise apartment and commercial blocks between them.
- Scarborough, York, East York and Etobicoke: detached homes with real pitched/gabled roof geometry, porches and chimneys; mixed brick palettes and mid-rise apartment buildings.
- Waterfront: the existing Queens Quay alignment with a planted promenade, improved water and subtle wave highlights.
- Destination shops have legible facade signs; homes retain their operable entrance and continuous approach.
- Sun shadows follow the active world tile at detailed quality. Lower quality keeps the building silhouettes but uses fewer facade/foliage details and disables the shadow pass.

Toronto reference material:
- City of Toronto, [West Queen West Heritage Conservation District Plan](https://www.toronto.ca/legdocs/mmis/2024/te/bgrd/backgroundfile-250706.pdf)
- City of Toronto, [North York at the Centre – Phase 1 Background Report](https://www.toronto.ca/wp-content/uploads/2024/10/9015-city-planning-north-york-at-the-centre-phase-1-background-report.pdf)
- Waterfront Toronto, [Queens Quay West](https://www.waterfrontoronto.ca/our-projects/queens-quay-west)

These documents inform the architectural vocabulary and do not supply any copied game assets.

## Technical implementation

`lib/game/city-architecture.ts` produces deterministic box and gable-prism instance batches. It is pure and uses no external models, textures, paid services, or network calls. All new generic buildings fit in the same central block parcel. The map generator preserves the original road, curb, crossing, and signal geometry. The existing navigation engine consumes the same tile generator; visual quality does not move main building footprints or roads. Named locations keep their existing door/interaction position.

The detailed mode enables a bounded 1536×1536 directional-light shadow map, and combines many thousands of world pieces in a handful of instanced meshes. The lower setting retains the whole street network and building styles. Windows are colour-shifted deterministically at night. Facade sign textures are generated locally and disposed on unmount.

## Validation before release

- Run `node --test tests/*.test.cjs`, `node node_modules/typescript/bin/tsc --noEmit`, and `bash scripts/build-verified.sh`.
- Review a static isometric render of the generated downtown, North York and Scarborough building batches.
- Still required: in a real WebGL browser, visually review the same corridors at day/dusk/night (including rain and snow), camera rotation, path/door interactions, player occlusion, streetcar and bus traffic, destination label overlap, and both graphics settings. Test desktop and mobile frame pacing and GPU memory. No live deployment or production performance claim until these checks are complete.

The static render is a separate inspection of the same generated tile geometry; it is not a screenshot of the running game and excludes dynamic traffic, user-interface labels and named destination assets.
