"""Dados do globo ILUSTRADO da landing (passos 1 e 2 do World). Não é tela do produto.

Fontes, todas locais (nenhum acesso à rede):
- Natural Earth 1:110m (pacote world-atlas, já instalado na cópia da Platform): terra e contorno do Brasil;
- IBGE (tools/world/data/ibge, da busca única): contorno dos estados.
Saída: public/media/world/globo.json  { dots:[lon,lat,…]*100, coast:[[…]], brasil:[[…]], ufs:[[…]] }
"""
import json, math, pathlib
HERE = pathlib.Path(__file__).resolve().parent
ATLAS = pathlib.Path(r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\GapCorePlatform-main\node_modules\world-atlas")
OUT = HERE.parent.parent / "public" / "media" / "world" / "globo.json"


def decode(topo):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for a in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in a:
            x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    def arc(i): return arcs[i] if i >= 0 else arcs[~i][::-1]
    def ring(r):
        out = []
        for i in r:
            seg = arc(i); out.extend(seg if not out else seg[1:])
        return out
    return arcs, ring


def polys(geom, ring):
    if geom["type"] == "Polygon": return [[ring(r) for r in geom["arcs"]]]
    if geom["type"] == "MultiPolygon": return [[ring(r) for r in p] for p in geom["arcs"]]
    return []


def inside(lon, lat, rings):
    c = False
    for r in rings:
        n = len(r); j = n - 1
        for i in range(n):
            xi, yi = r[i]; xj, yj = r[j]
            if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: c = not c
            j = i
    return c


def q(line, step=1):
    return [v for p in line[::step] for v in (round(p[0] * 100), round(p[1] * 100))]


def main():
    land = json.loads((ATLAS / "land-110m.json").read_text())
    arcs, ring = decode(land)
    P = []
    for g in land["objects"]["land"]["geometries"]:
        for p in polys(g, ring):
            xs = [x for r in p for x, _ in r]; ys = [y for r in p for _, y in r]
            # ilhas pequenas cortadas no antimeridiano (Fiji) viram uma faixa falsa no teste de paridade: ficam de fora
            if max(xs) - min(xs) > 180 and sum(len(r) for r in p) < 60: continue
            P.append(((min(xs), min(ys), max(xs), max(ys)), p))
    # pontos quase equidistantes (espiral de Fibonacci) — só os que caem em terra
    N = 84000; dots = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(N):
        z = 1 - 2 * (i + 0.5) / N
        lat = math.degrees(math.asin(z)); lon = math.degrees((i * ga) % (2 * math.pi)) - 180
        if lat < -60: continue  # sem Antártida: o globo da landing mostra a América do Sul de frente
        for (x0, y0, x1, y1), p in P:
            if x0 <= lon <= x1 and y0 <= lat <= y1 and inside(lon, lat, p):
                dots += [round(lon * 100), round(lat * 100)]; break
    coast = [q(a) for a in arcs if len(a) > 1 and not any(p[1] < -58 for p in a)]

    countries = json.loads((ATLAS / "countries-110m.json").read_text())
    _, cring = decode(countries)
    br = next(g for g in countries["objects"]["countries"]["geometries"] if str(g.get("id")) == "076")
    brasil = [q(r) for p in polys(br, cring) for r in p]

    ufs_fc = json.loads((HERE / "data" / "ibge" / "malha-br-ufs-minima.json").read_text("utf-8"))
    ufs = []
    for f in ufs_fc["features"]:
        g = f["geometry"]; rings = g["coordinates"] if g["type"] == "Polygon" else [r for p in g["coordinates"] for r in p]
        for r in rings: ufs.append({"uf": f["properties"]["codarea"], "l": q(r, 2 if len(r) > 60 else 1)})
    sc = json.loads((HERE / "data" / "ibge" / "malha-municipio-4205407.json").read_text("utf-8"))["features"][0]["geometry"]
    floripa = [q(r) for r in (sc["coordinates"] if sc["type"] == "Polygon" else [r for p in sc["coordinates"] for r in p])]

    data = {"fontes": "Natural Earth (world-atlas 1:110m); IBGE, malhas territoriais", "dots": dots, "coast": coast,
            "brasil": brasil, "ufs": ufs, "floripa": floripa}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(",", ":")), "utf-8")
    print("pontos de terra:", len(dots) // 2, "linhas de costa:", len(coast), "UFs:", len(ufs), "bytes:", OUT.stat().st_size)


if __name__ == "__main__":
    main()
