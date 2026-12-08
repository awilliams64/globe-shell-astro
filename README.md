# Globe Shell · Astro UXDS

**UNCLASSIFIED · Prototype**

An interactive globe and interface shell built on the [Astro UX Design System](https://www.astrouxds.com/): classification banners, Global Status Bar with UTC clock, `rux-container` panels and Astro controls, with every color taken from Astro design tokens. Dark theme is the default; a switch turns on Astro's light theme. A version without Astro lives in the `globe-shell` repo.

The page is a single self-contained HTML file (`index.html`) with no server required. Open it in a browser, or serve it with GitHub Pages. Only the Roboto fonts load from Google Fonts; without them it falls back to system fonts.

## What's included

- **Globe:** perspective-projected Earth with graticule and Natural Earth 50m coastlines and borders (coarse outlines while moving, full detail when still).
- **Camera:** quaternion orbit camera with tumble, roll, zoom, inertia, north-up leveling, Orbit Earth / Orbit focus pivot, and Follow.
- **Focus:** click the globe to drop a focus point; the right panel shows its position. Scenario layers can register their own clickable targets.
- **Interface shell:** Astro classification banners and Global Status Bar (app name, UTC clock, an empty right-side slot), a left column with Display and Scenario panels, a right column with Focus, Camera and Details panels, a timeline panel (restart, play/pause, loop, speed, scrubber, T+ clock), and camera tool buttons over the globe. The Scenario and Details panels are empty slots for new content.
- **Theming:** Astro dark theme by default; the Light theme switch applies Astro's `light-theme` class.
- **Phone layout:** below 900 px the globe comes first and the panels stack under it; the status bar hides its clock below 640 px.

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

Other members: `S` (state: `t`, `playing`, `focus`, `cam`), `DUR`, `RE`, `toLL`, `unproj`, vector helpers (`dot`, `norm`, `unit`, `cross`), `setFocus`, `removeLayer`. Scenario length (`DUR`) and the home view (`HOME`) are constants at the top of the script.

## Editing

Edit `src/visualizer.tpl.html`, then rebuild:

```bash
python3 build.py
```

`build.py` injects the Astro vendor files from `src/vendor` and the coastline and border outlines from `src/world-outlines.txt` (Natural Earth 50m via the `world-atlas` package), so `index.html` stays a single file.
