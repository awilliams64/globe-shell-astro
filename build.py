#!/usr/bin/env python3
"""Build index.html from the page template, the Astro UXDS vendor files and the coastline data.

The template (src/visualizer.tpl.html) holds the page body: styles, markup and script.
Injected at build time so index.html stays a single self-contained file:
  __ASTRO_CSS__  src/vendor/astro-web-components.css  (Astro base styles and design tokens)
  __ASTRO_JS__   src/vendor/astro.bundle.js           (the Astro web components this page uses)
  __WORLD__      src/world-outlines.txt               (Natural Earth 50m via world-atlas)
  __SATJS__      src/vendor/satellite.bundle.js       (satellite.js 7.1.0 SGP4, MIT; rebuild with tools/satellite)
  __SIMJS__      src/sim.js                           (clock, propagation, orbit paths, ground tracks, 3D models)

Usage: python3 build.py
"""
from pathlib import Path

ROOT = Path(__file__).parent
HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="Globe shell: interactive globe and interface base for new visualizers, with a UTC clock, SGP4 orbit propagation and 3D satellite models, built on the Astro UX Design System. Unclassified.">
</head>
<body>
"""
TAIL = "\n</body>\n</html>\n"

def main():
    src = ROOT / "src"
    tpl = (src / "visualizer.tpl.html").read_text(encoding="utf-8")
    parts = {
        "__ASTRO_CSS__": (src / "vendor" / "astro-web-components.css").read_text(encoding="utf-8"),
        "__ASTRO_JS__": (src / "vendor" / "astro.bundle.js").read_text(encoding="utf-8").replace("</script", "<\\/script"),
        "__WORLD__": (src / "world-outlines.txt").read_text(encoding="utf-8").strip(),
        "__SATJS__": (src / "vendor" / "satellite.bundle.js").read_text(encoding="utf-8").replace("</script", "<\\/script"),
        "__SIMJS__": (src / "sim.js").read_text(encoding="utf-8").replace("</script", "<\\/script"),
    }
    for key, val in parts.items():
        assert key in tpl, f"template is missing the {key} placeholder"
        tpl = tpl.replace(key, val)
    out = HEAD + tpl + TAIL
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    print(f"wrote index.html ({len(out)/1024:.0f} KB)")

if __name__ == "__main__":
    main()
