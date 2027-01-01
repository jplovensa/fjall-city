# Fjäll City

A Babylon.js showroom for Fjäll Group’s coastal architectural collection. The opening visits the coast, the Coastal Ribbon Estate, City Hall’s dome, Solara Tide and the EPS factory. Collection stops offer orbit and first-person viewpoints. **The Solar Run** and **Free drive** are available from the opening menu.

## Play locally

Use Node.js 22.12 or later and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production package, run `npm run build` and serve the contents of `dist/` over HTTP. `npm run preview` serves that package locally. The city scene assets are bundled with the build. The city, furnished models and material maps are included in the build.

| Control | Action |
| --- | --- |
| WASD or arrow keys | Accelerate, brake/reverse and steer. In walking view, move forward/back and turn. |
| Space | Handbrake. Steer at speed while holding it to gain drift points. |
| E | Interact with the active marker, or exit/enter the car at a stop. |
| C | Switch between chase and cockpit views. |
| R | Recover at the latest mission checkpoint. |
| Esc | Pause or resume. |
| Touch | On-screen steering, pedals, handbrake and interaction. |

Choose **GT** for a looser rear end or **Touring** for more grip. **Free roam** removes the timer and mission checkpoints. The driving surface follows the original asphalt geometry and the pedestrian surface includes surrounding terrain and paths. The minimap shows the route, the current marker and the EPS factory turn-off from Arrival Boulevard.

## Collection controls

Choose **Orbit** to drag the view and scroll or pinch to zoom. Choose **Walkthrough** to walk with WASD or the on-screen direction buttons. Drag to look around and use **Reset view** to return to the current viewpoint. Escape switches back to orbit. The factory equipment, villa walls and modeled ground surfaces constrain movement. Starting a driving mode uses its own controls and navigation.

Forest Sanctuary includes the furnished courtyard, living and dining pavilion, kitchen, two garden suites and bathing pavilion. Shelter of Sky includes the living and dining room, kitchen and both bedrooms. Use the villa selector in Solara Tide to switch between the Family Estate, One Bedroom and Two Bedrooms. Each displays its own room viewpoints.

Veil of Light’s entrance, living room and dining area share one walkable ground floor. Choose **Stair and loft** to start on the upper floor. The Family Estate also uses dedicated viewpoints to start on its different levels.

At the **Fjäll Group EPS Factory**, **Run the GX-100 production line** follows bead receiving, pre-expansion, conditioning, block moulding, cooling, inspection and EPS cutting. The composite line stages the Kalsi facings, applies PU adhesive, lays fibreglass mesh, adds the EPS core, presses the panel and reveals its cross-section. **Watch panel assembly** drives the workers and panel in the browser. The Blender-authored skeletons, planted steps, timed hand grips and panel motion share a scrub-safe timeline. The roller jig supports the panel while the foreman braces the fixed board and the installer seats the joint. Use **Inspect a GX-100 sample** to move the inspection gauge, reveal the layer stack and review an example sample record. The demonstrations support chapter selection, playback and timeline scrubbing. The line illustrates the material sequence with compressed timing and enlarged cross-sections.

The factory apron connects on foot to GreenShift Studio, the Workers’ Shelter and the Fjäll Group Office. GreenShift has aligned mesh task chairs, walnut workbenches, a recessed coordination display and architectural GreenShift lightboxes. The office pairs a curved bronze arrival screen and a skylit travertine reception with a bespoke model gallery, open office, director’s room and meeting room. The office layout calculates seat angles using each model’s actual forward direction. The furniture positions and collision footprints share the layout in `src/campus-furniture.js`.

## Blender pipeline

The source used for conversion was the Fjäll City GLB export accompanying the supplied SketchUp model. The archived SketchUp companion matched the supplied file byte for byte. `tools/prepare_city.py` imports the city into Blender, joins meshes by district, adds surface detail and PBR roughness, exports navigation triangles, and optionally renders Fjäll Hall with Cycles. `tools/prepare_vehicle.py` builds the original vehicle. `tools/prepare_sky.py` generates the coastal HDR environment.

```sh
blender -b -t 8 -P tools/prepare_city.py -- /path/to/Fjall_City_Render.glb /tmp/fjall-city-assets courtyard.jpg
blender -b -P tools/prepare_vehicle.py -- public/assets/fjall-gt.glb
python tools/prepare_sky.py public/assets/coastal-sky.hdr
node tools/optimize_city.mjs /tmp/fjall-city-assets/fjall-city.glb public/assets/fjall-city.glb
```

The game GLB preserves full-precision positions when compressing the scene. It removes placeholder tree meshes superseded by the scanned planting and reduces the distant crowd for real-time rendering. The editable Blender scene keeps the full-detail crowd. If you change the road geometry, regenerate the navigation and road map assets and check the quest markers and minimap route against the new roads.

`tools/repair_collection.py` audits named collection meshes and removes coincident or degenerate faces before a Blender bake. Keep walk-zone geometry in sync with the repaired file. To regenerate the GX-100 workshop and optional editable Blender scene:

```sh
node tools/unpack_worker.mjs public/assets/crowd-worker.glb /tmp/worker.glb
blender -b -t 6 -P tools/rebuild_gx100_assembly.py -- /tmp/worker.glb /tmp/gx100.glb /tmp/Fjall_GX100_Assembly.blend
node tools/optimize_assembly.mjs /tmp/gx100.glb public/assets/gx100-assembly.glb
```

The Blender script authors the workshop, materials, crew and motion together. Keep the 14-second export and exhibit chapter times in sync when changing the sequence. ImageMagick is used to shrink oversized source textures before deployment.

The Blender bake applies `tools/finish_architecture.py` to the original district meshes. It adds fitted terrace courses, raised roof seams and remodelled terrace upholstery, and assigns separate finishes to the main architectural surfaces. Six rigged courtyard guests load when a visitor approaches Fjäll Hall. Their source credits are recorded in [ASSET_CREDITS.md](ASSET_CREDITS.md).


## Veil of Light

The Veil of Light integration uses the original architecture and Modern Tropical furnishings from the [standalone showroom](https://github.com/jplovensa/veil-of-light). The build removes the earlier Veil geometry from District 09, positions the furnished villa on the city plot, and bakes a walk zone from the model.

```sh
node tools/build_veil.mjs /path/to/veil-of-light/dist/assets /path/to/initial-city.glb public/assets
```

Pass a city GLB that still contains the original Veil of Light geometry.

## Rebuilt collection

The Coastal Ribbon Estate imports the supplied SketchUp model at its authored scale on a dedicated coastal plot. It retains the four furnished residences, cliff terrain and approach roads. The runtime uses the city ocean and builds walkthrough collision from the estate geometry. City Hall’s Babylon.js dome houses the Fjäll Knowledge gallery, with exhibits on design coordination, GX-100 panels, RoR roofing and BEMMELS. Lagoon Bridge Station has a walkable steel-truss crossing and a deck cutaway that separates the walking surface from the EPS core and frame. The bridge is a showroom concept. Shelter of Sky and Forest Sanctuary use the furnished scenes from the [Shelter of Sky catalogue](https://github.com/jplovensa/shelter-of-sky) and [Forest Sanctuary](https://github.com/jplovensa/forest-sanctuary). All nine Solara Tide plots use the three [Solara Tide villa models](https://github.com/jplovensa/solara-tide). The city uses the showroom’s Modern Tropical furnishings for Shelter of Sky and opens the villa entrances used in the walking routes.

```sh
node tools/build_showrooms.mjs /path/to/source-models public/assets
```

The source folder contains the furnished viewer exports `shelter.glb` and `forest.glb`, the original Solara GLBs and navigation JSON files, and `city.glb` from the stage before replacing districts 08, 09, 10 and 16. ImageMagick’s `convert` resizes oversized source textures. The packing step preserves full-precision vertex positions, splits Shelter of Sky into two GLB assets that mount together, and writes the corresponding walk zones.

Regenerate the estate GLB and its walkthrough geometry with `tools/pack-coastal-estate.mjs`. It uses the OpenSKP reader from an installed package or the module path in `COASTAL_SKP_READER`.

## Harbor and hillside villas

Open **Fjäll Harbor** and board the ferry to **Ribbon Pier**. The crossing can run in either direction and ends in a pier walkthrough. Switch between the wide camera and the bow view, or take the helm. Use W/S to adjust throttle and A/D to steer inside the marked sailing corridor. Touch controls are shown at the helm. Docking assist handles the final approach. You can skip to the destination or use Escape to return to departure. Walk from the landing through the Ribbon Promenade pavilion, past the Estate Overlook and Bay Lookout, and up to Lagoon Terrace. From the terrace the contour promenade and garden loop lead to all eight hillside villas. Each villa has a separate bedroom, bathroom and kitchen layout. Select a villa and room from **Views**, or walk between rooms through the open doorways. In Coastal Ribbon Estate, use the same selector to tour West Residence, Cliff Suites, Main House and Arrival Wing. The terraces and planted areas use the imported island terrain for their levels, and the render and walk surfaces share the same deck geometry. The coast and its instanced furnishing kit load when the visitor opens the coastal route or boards the ferry.

## Campus furnishings

Build the campus desks, workbenches, conference table and prototype island in Blender. Pack them alongside the existing Veil of Light furnishings and the licensed mesh task chair.

```sh
blender -b -P tools/build_campus_furniture.py -- /path/to/desks.glb
node tools/pack_campus_furniture.mjs public/assets/veil-of-light.glb /path/to/task-chair.glb /path/to/desks.glb public/assets/campus-furnishings.glb
```

## Showroom assets

The original planting positions come from `tools/extract_planting.py`. Broadleaf
trees combine two baked EZ-Tree shapes with photographed Poly Haven foliage.
Selected desktop groves also retain the scanned coastal trunk. Palms, distant
crowns and regional thin instances share geometry and material templates.
To rebake, install `@dgreenheck/ez-tree@1.1.0` and `three` in a separate npm
directory and pass that directory to `node tools/bake-ez-trees.mjs`.
`tools/prepare_tree.mjs` and `tools/prepare_surface_maps.py` prepare the scan and
photographic atlases. Source and licence links are in [ASSET_CREDITS.md](ASSET_CREDITS.md).

The MakeHuman-based visitor rigs use sampled walkway heights, planted steps
and proximity-driven head turns and greetings. Both ferry piers have visitors.
Phones load smaller meshes and textures on demand. `npm run build` generates
these variants in `dist/assets` from the existing rigged crowd assets.

Walkthrough floors and walls are prepared from the furnished geometry and the Solara villas’ authored collision data. Navigation loads when a visitor first requests a walkthrough. The EPS factory uses the slabs and obstacles in `src/factory-site.js`. `tools/prepare_coastal_light.mjs` derives a reflection panorama from the licensed coastal sky. Desktop rendering uses cascaded shadows and a reduced-resolution ambient occlusion pass where supported. Mobile and software renderers use a single shadow map.


### Asset builds and progressive loading

`npm run optimize:assets -- --report` inventories standalone and embedded
textures and model sizes. `npm run build` runs Vite and optimises the copied
assets in `dist/assets`. To write a separate asset build, use
`npm run optimize:assets -- --input public/assets --output /path/to/assets`.

The optimiser preserves authored node and material names, deduplicates glTF
resources, caps colour maps at 2048 px and normal/packed maps at 1024 px,
and uses WebP when it reduces the payload. It preserves authored vertex
positions while encoding geometry with Meshopt. The decoder is served from
`assets/meshopt-decoder.js`. The production build generates a furniture-only
Veil package for Drop Pod tours.

Boot loads the base city, shared car, lighting, water and navigation, then
opens the main menu. The opening sequence is available through **Replay
opening**. Vegetation and civic detail load after the first view. Furnished
zones stream on selection or when driving nearby, and exhibit assets load on
entry. Meshes, textures and animation data from departed detail zones are
released through a bounded cache. Mobile and low-memory GPUs start with a
lower render pixel budget.

## Street Drive and shared rooms

Open Street Drive from the main menu or use `?drive=street`. **M** opens the
destination map. **H** sounds the horn in solo play or a room. **C** cycles close chase,
wide chase and driver views. On touchscreens, steer on the left and brake or
accelerate on the right. Street Drive allows driving over grass, plazas and
other continuous terrain. Cars lose traction off asphalt and rebound from
solid walls and tree trunks. Glancing impacts slide against the obstacle.
Hard corner hits can spin the car, and visible dents persist until repair.
Press **R** or use **Tow & repair** to summon help after a damaging crash.
Both vehicles visibly dent at the contact point. After a hard crash, a traffic
driver who finds a clear shoulder pulls over and steps out before returning to
the car. The character uses an existing crowd rig loaded only for the scene.
Solo traffic follows left-hand lanes, queues at marked junctions and honks
when the player keeps its lane blocked. Phones display up to five nearby
traffic cars. Cars yield to pedestrians and use the rendered showroom walls
for vehicle collision. The Solar Run retains its road surface.
Regenerate the compact showroom and city collision data with
`node tools/bake-driving-walls.mjs`. Both solo traffic and room drivers can
make contact with your car. **N** toggles browser-generated vehicle and ferry sound. Ferry pilots can use
**C** to change views and **H** to sound the horn.

For local multiplayer, run `npm ci` and `npm ci --prefix server`, then run
`npm run dev` and `npm start --prefix server` in separate terminals. Open the
local Vite URL in two sessions, select Multiplayer, and join the same room code.

Production rooms use Cloudflare Workers with one hibernating Durable Object per
room, up to 12 drivers. The Worker exposes `/health` and accepts WebSockets at
`/room/<CODE>`. The city stays on GitHub Pages. From a Workers Free account,
deploy with `npx wrangler@4.177.0 deploy --config server/wrangler.jsonc`.
Set `public/assets/street-rooms.json` to the deployed `wss://` origin for the
next Pages build. For local testing of the Cloudflare runtime, use
`npx wrangler@4.177.0 dev --config server/wrangler.jsonc`; the Vite client
uses port 8787 by default. Configure `ALLOWED_ORIGINS` in the Wrangler file
if the game is served from a different origin.
