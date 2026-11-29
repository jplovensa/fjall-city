# Fjäll City

A Babylon.js driving and exploration game set in Fjäll Group’s coastal architectural model. The original chapter, **The Solar Run**, takes you from Arrival Boulevard to Fjäll Hall and then along the lagoon to Solara Tide. Collect the commissioning kit at Fjäll Hall and make the waterfront delivery before the handover.

## Play locally

Use Node.js 22.12 or later and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production package, run `npm run build` and serve the contents of `dist/` over HTTP. `npm run preview` serves that package locally. All runtime assets are local to the build.

| Control | Action |
| --- | --- |
| WASD or arrow keys | Accelerate, brake/reverse and steer. In walking view, move forward/back and turn. |
| Space | Handbrake. Steer at speed while holding it to gain drift points. |
| E | Interact with the active marker, or exit/enter the car at a stop. |
| C | Switch between chase and cockpit views. |
| R | Recover at the latest mission checkpoint. |
| Esc | Pause or resume. |
| Touch | On-screen steering, pedals, handbrake and interaction. |

Choose **GT** for a looser rear end or **Touring** for more grip. **Free roam** removes the timer and mission checkpoints. The driving surface follows the original asphalt geometry and the pedestrian surface includes surrounding terrain and paths. The minimap shows the route and the current marker.

## Blender pipeline

The source used for conversion was the Fjäll City GLB export accompanying the supplied SketchUp model. The archived SketchUp companion matched the supplied file byte for byte. `tools/prepare_city.py` imports the city into Blender, joins meshes by district, adds surface detail and PBR roughness, exports navigation triangles, and optionally renders Fjäll Hall with Cycles. `tools/prepare_vehicle.py` builds the original vehicle. `tools/prepare_sky.py` generates the coastal HDR environment.

```sh
blender -b -t 8 -P tools/prepare_city.py -- /path/to/Fjall_City_Render.glb /tmp/fjall-city-assets courtyard.jpg
blender -b -P tools/prepare_vehicle.py -- public/assets/fjall-gt.glb
python tools/prepare_sky.py public/assets/coastal-sky.hdr
node tools/optimize_city.mjs /tmp/fjall-city-assets/fjall-city.glb public/assets/fjall-city.glb
```

The game GLB keeps the architectural geometry and reduces the polygon count of the crowd for real-time rendering. The editable Blender scene keeps the full-detail crowd. If you change the road geometry, regenerate the navigation and road map assets and check the quest markers and minimap route against the new roads.
