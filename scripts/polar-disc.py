"""Build the rotatable map for the student desk; the app reads the checked-in SVG.

Usage: python scripts/polar-disc.py /path/to/ne_110m_land.geojson
Source: Natural Earth 1:110m land (public domain; no borders or names).
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
"""

import json
import math
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/images/disco-polar.svg"
MERIDIAN = -51.05  # Macapá, at the sunward edge of the disc at local solar noon.


def delta(lon, other):
    """Signed shortest longitude difference, including across the date line."""
    return (other - lon + 180) % 360 - 180


def north_ring(ring):
    points = []
    for a, b in zip(ring, ring[1:]):
        if a[1] >= 0:
            points.append(a)
        if (a[1] >= 0) != (b[1] >= 0):
            lon = a[0] + delta(a[0], b[0]) * a[1] / (a[1] - b[1])
            points.append((lon, 0))
    if len(points) < 3:
        return ""

    line = []
    for a, b in zip(points, points[1:] + points[:1]):
        # Follow the rim between two equator crossings, rather than cutting a chord through land.
        steps = 1
        if a[1] == b[1] == 0:
            steps = max(1, math.ceil(abs(delta(a[0], b[0])) / 2))
        for j in range(steps):
            angle = math.radians(a[0] + delta(a[0], b[0]) * j / steps - MERIDIAN)
            # Azimuthal equidistant projection: concentric parallels, equator at radius 100.
            r = (90 - a[1]) / 90 * 100
            xy = (round(100 - r * math.cos(angle), 1), round(100 + r * math.sin(angle), 1))
            if not line or math.dist(xy, line[-1]) > 0.22:
                line.append(xy)
    return "M" + " ".join(f"{x:g},{y:g}" for x, y in line) + "Z" if len(line) > 2 else ""


def build(source):
    paths = []
    for feature in json.loads(source.read_text())["features"]:
        geometry = feature["geometry"]
        polygons = geometry["coordinates"]
        if geometry["type"] == "Polygon":
            polygons = [polygons]
        for polygon in polygons:
            paths.extend(north_ring(ring) for ring in polygon)
    land = "".join(paths)
    parallels = "".join(
        f'<circle cx="100" cy="100" r="{r:.1f}"/>' for r in (16.7, 33.3, 50, 66.7, 83.3)
    )
    meridians = "".join(
        f'<path d="M100 0V200" transform="rotate({n} 100 100)"/>' for n in range(0, 180, 15)
    )
    OUT.write_text(f'''<svg id="hemisferio" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<title>Hemisfério norte em projeção polar</title><desc>Continentes em papel claro sobre o oceano azul. Costa: Natural Earth, domínio público.</desc>
<defs><pattern id="paper" patternUnits="userSpaceOnUse" width="1.9" height="1.9"><path d="M0 1.9 1.9 0" stroke="#526f80" stroke-width=".26" opacity=".36"/></pattern><path id="land" d="{land}"/></defs>
<circle cx="100" cy="100" r="100" fill="#9dc2d8"/>
<use href="#land" fill="#f7f9f8" stroke="#486981" stroke-width=".42" stroke-linejoin="round"/>
<use href="#land" fill="url(#paper)"/>
<g stroke="#55728a" stroke-width=".32" opacity=".62" fill="none">{parallels}{meridians}</g>
</svg>''', encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/polar-disc.py ne_110m_land.geojson")
    build(Path(sys.argv[1]))
    print(OUT.name, OUT.stat().st_size, "bytes")
