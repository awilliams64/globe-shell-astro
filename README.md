# Globe Shell · Astro UXDS

**UNCLASSIFIED · Prototype**

An interactive globe and interface shell built on the [Astro UX Design System](https://www.astrouxds.com/): classification banners, Global Status Bar with UTC clock, `rux-container` panels and Astro controls, with every color taken from Astro design tokens. It runs a real UTC clock and propagates satellites with SGP4, with orbit paths, ground tracks and wireframe 3D models. Dark theme is the default; a switch turns on Astro's light theme. A version without Astro lives in the `globe-shell` repo.

The page is a single self-contained HTML file (`index.html`) with no server required. Open it in a browser, or serve it with GitHub Pages. Only the Roboto fonts load from Google Fonts; without them it falls back to system fonts.

## What's included

- **Globe:** perspective-projected Earth with graticule and Natural Earth 50m coastlines and borders (coarse outlines while moving, full detail when still).
- **Camera:** quaternion orbit camera with tumble, roll, zoom, inertia, north-up leveling, Orbit Earth / Orbit focus pivot, and Follow.
- **Focus:** click the globe to drop a focus point, or a satellite to track it; the right panel shows its position. Scenario layers can register their own clickable targets.
- **Interface shell:** Astro classification banners and Global Status Bar (app name, UTC clock, an empty right-side slot), a left column with Display and Scenario panels, a right column with Focus, Camera and Details panels, a timeline panel (restart, play/pause, loop, speed, scrubber, T+ clock), and camera tool buttons over the globe. The Scenario and Details panels are empty slots for new content.
- **Theming:** Astro dark theme by default; the Light theme switch applies Astro's `light-theme` class.
- **Phone layout:** below 900 px the globe comes first and the panels stack under it; the status bar hides its clock below 640 px.

## Clock, orbits and 3D models

The shell runs on real time and propagates satellites with SGP4, the model used for public two-line elements (TLEs).

- **Clock:** the scenario starts at the current UTC hour and spans a 24-hour window. The timeline shows the simulation time in UTC; **Now** jumps to the current time at real-time speed (×1), and the multiplier goes up to ×3600. The Earth turns under the satellites using Greenwich sidereal time.
- **Propagation:** [satellite.js](https://github.com/shashwatak/satellite-js) 7.1.0 (MIT), the SGP4 parts only, bundled as `src/vendor/satellite.bundle.js`. Paste TLEs (two lines, with an optional name line) or CelesTrak OMM JSON, or load a `.txt`/`.tle`/`.json` file. Elements more than 30 days from the time window are flagged, since SGP4 drifts the further it runs from the element epoch.
- **Sample orbits:** five notional satellites (ISS-like LEO, sun-synchronous, GPS-like MEO, GEO at 105°W, Molniya), with their element epoch set to the start of the time window. They are not real objects.
- **Orbit paths and ground tracks:** each satellite's orbit is drawn for one period around the current time; ground tracks show the sub-satellite path half a period back (dashed) and one period ahead (solid), capped at 6 hours.
- **Tracking:** click a satellite on the globe or in the Satellites list to track it. The focus panel shows its sub-satellite point, altitude, speed, period, inclination, eccentricity and element epoch. With **Orbit focus** the camera rides along with the satellite and turns with its local vertical, and you can zoom in to about 20 m.
- **3D models:** satellites are drawn as wireframe models oriented with +X along the velocity and +Y away from Earth. The built-in model is a generic bus with two solar wings, a nadir sensor and a zenith dish. **Load glTF / GLB** replaces it with your own model (`.glb`, or `.gltf` with embedded buffers); its triangles are reduced to border and crease edges. Models are drawn at real size up close and at least 36 px across when zoomed out (like Cesium's minimum pixel size); with more than 40 satellites only the tracked one gets a model.

## PWSA Constellation (Astro UXDS)

`pwsa/index.html` is a standalone page built on this shell: the notional PWSA missile warning and tracking constellation (T1, T1+T2 and T1–T3 build-outs) styled with the Astro UX Design System. It bundles the Astro web components (v8.0.1) and design tokens inline, so it stays a single file. On GitHub Pages it is served at `/pwsa/`.

## Astro UXDS

- **Components used:** `rux-classification-marking`, `rux-global-status-bar`, `rux-clock`, `rux-container`, `rux-button`, `rux-segmented-button`, `rux-switch`, `rux-slider`, `rux-checkbox`, `rux-status`, `rux-monitoring-icon` and `rux-icon` (a handful of icons only), from `@astrouxds/astro-web-components` 8.0.1.
- **Vendored:** `src/vendor/astro-web-components.css` (Astro base styles and tokens) and `src/vendor/astro.bundle.js` (those components bundled into one script) are injected by `build.py`.
- **Updating Astro:** in `tools/astro`, change the version in `package.json`, run `npm install` then `npm run build`, then `python3 build.py`. To use another component or icon, add it to `entry.js` (icons: the `KEEP` list in `build.mjs`).
- **Canvas colors:** the globe reads Astro tokens at runtime (`--color-background-base-default`, `--color-border-interactive-muted`, `--color-text-secondary`, and so on), so it follows the theme. For data layers, use the `--color-data-visualization-*` tokens and keep the status colors for status.
- **Not Astro:** the globe itself is custom canvas drawing, since Astro has no globe component.

## Controls

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Tumble globe | Drag | Arrow keys |
| Roll | Shift-drag or right-drag; two-finger twist | Q / E |
| Zoom | Scroll or pinch | + / − |
| Set focus | Click | |
| Reset view | Double-click | |
| Play / pause | ⏸ / ▶ button | Space |

## Adding content

Scenario code talks to the shell through `window.VIZ`:

```js
const site = VIZ.llv(39.66, 124.70);            // lat, lon (, altitude km) -> ECEF km
VIZ.addLayer((g, t, api) => {                     // runs every frame; g is the 2D canvas context, t is scenario seconds
  const p = api.proj(site[0], site[1], site[2], [0, 0, 0, 0]);  // [x, y, nearSide, hidden]
  if (p[3]) return;
  g.fillStyle = api.C().accent; g.fillRect(p[0] - 3, p[1] - 3, 6, 6);
  api.label(g, 'Sohae', p[0] + 7, p[1] - 6, api.C().muted, 10);
  api.hits().push({ x: p[0], y: p[1], f: { kind: 'launch site', name: 'Sohae', p: site } });  // clickable
});
VIZ.flyTo(40, 130);
VIZ.slots.left.innerHTML = '…';                   // Scenario / Details panel placeholders (rux-container bodies)
```

Other members: `S` (state: `t` seconds into the time window, `epoch` its UTC start in ms, `playing`, `focus`, `cam`), `dur()`, `epoch()`, `simDate()`, `setWindow`, `jumpNow`, `RE`, `toLL`, `unproj`, `camera()`, `pxPerKm(p)`, vector helpers (`dot`, `norm`, `unit`, `cross`), `setFocus`, `follow`, `removeLayer`, and `ui` (panel controls that match this page's style). A focus object can carry `pos(t)` to move with time and `info(t)` for extra rows in the focus panel. The home view (`HOME`) is a constant at the top of the script.

The sim module is also scriptable through `VIZ.sim`:

```js
VIZ.sim.loadElements(tleText, 'my-catalog');      // TLEs or OMM JSON
VIZ.setWindow(Date.UTC(2026, 11, 10, 0, 0), 2 * 86400);  // time window: start (UTC ms) and length (s)
VIZ.jumpNow();                                    // current time at ×1
const t = VIZ.simDate();                          // current simulation time as a Date
```

## Editing

Edit `src/visualizer.tpl.html`, then rebuild:

```bash
python3 build.py
```

`build.py` injects the Astro vendor files from `src/vendor` and the coastline and border outlines from `src/world-outlines.txt` (Natural Earth 50m via the `world-atlas` package), so `index.html` stays a single file.

The satellite features live in `src/sim.js`, which talks to the page only through `window.VIZ`. To update satellite.js, change the version in `tools/satellite/package.json`, then run `npm install` and `npm run build` there, and `python3 build.py`.
