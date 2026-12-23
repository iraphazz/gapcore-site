"""Contorno vetorial do símbolo da GAPCORE, a partir de public/media/brand/gapcore-logo-original.png (Ajuste 5.6).

Não é um redesenho: segue a borda de 50% da imagem original (marching squares, com fração de pixel) e ajusta curvas de
Bézier a ela, com erro máximo TOL. Os cantos são o encontro das curvas vizinhas. No fim compara as duas silhuetas.

  py tools/brand/vetorizar.py            gera public/media/brand/gapcore-simbolo.svg
  py tools/brand/vetorizar.py <pasta>    também grava a comparação sobreposta (8x)
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw

BRAND = pathlib.Path(__file__).resolve().parents[2] / "public/media/brand"
SRC = BRAND / "gapcore-logo-original.png"
DST = BRAND / "gapcore-simbolo.svg"
TOL = 0.22   # px da imagem original
APARA = 2.2  # px perto do canto, onde o antialias arredonda a ponta: fora do ajuste
# Cantos da marca (posição aproximada na imagem original; o valor exato sai do ajuste).
CANTOS = [[(75, 229), (280, 150)], [(57, 235), (186, 170), (214, 170), (257, 142), (221, 209), (220, 183)]]


def contornos(g):
    """Marching squares em 0,5; centro do pixel (i, j) em (i + 0,5, j + 0,5)."""
    seg = {}
    H, W = g.shape
    for y in range(H - 1):
        for x in range(W - 1):
            v = [g[y, x], g[y, x + 1], g[y + 1, x + 1], g[y + 1, x]]
            c = sum((a > 0.5) << i for i, a in enumerate(v))
            if c in (0, 15): continue
            k = lambda a, b: (0.5 - a) / (b - a)
            e = [((x + k(v[0], v[1])), y, ("h", x, y)), (x + 1, y + k(v[1], v[2]), ("v", x + 1, y)),
                 (x + k(v[3], v[2]), y + 1, ("h", x, y + 1)), (x, y + k(v[0], v[3]), ("v", x, y))]
            tab = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)], 6: [(0, 2)], 7: [(3, 2)],
                   8: [(2, 3)], 9: [(2, 0)], 10: [(0, 1), (2, 3)], 11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}
            for a, b in tab[c]: seg[e[a][2]] = (e[b][2], (e[a][0] + 0.5, e[a][1] + 0.5))
    out = []
    while seg:
        k0 = k = next(iter(seg)); pts = []
        while k in seg: k, p = seg.pop(k); pts.append(p)
        if k == k0 and len(pts) > 60: out.append(np.array(pts))
    return out


B = lambda t: np.stack([(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3], 1)


def ajusta(p, t0=None, t1=None):
    """Bézier cúbica por mínimos quadrados, com reparametrização; divide ao meio (tangente contínua) se passar de TOL."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = d / d[-1]
    n = max(3, min(len(p) // 4, 8))
    unit = lambda v: v / np.hypot(*v)
    if t0 is None: t0 = unit(p[n] - p[0])
    if t1 is None: t1 = unit(p[-1 - n] - p[-1])
    for _ in range(12):
        b = B(t); L = d[-1]
        # incógnitas: comprimento das duas alças
        A = np.stack([(b[:, 1:2] * t0).ravel(), (b[:, 2:3] * t1).ravel()], 1)
        r = (p - (b[:, :1] + b[:, 1:2]) * p[0] - (b[:, 2:3] + b[:, 3:]) * p[-1]).ravel()
        a = np.clip(np.linalg.lstsq(A, r, rcond=None)[0], L * 0.05, L * 0.8)
        c = np.array([p[0], p[0] + t0 * a[0], p[-1] + t1 * a[1], p[-1]])
        d1 = 3 * (np.stack([(1 - t) ** 2, 2 * t * (1 - t), t * t], 1) @ np.diff(c, axis=0))
        e = b @ c - p
        t = np.clip(t - (e * d1).sum(1) / np.maximum((d1 ** 2).sum(1), 1e-9), 0, 1)
    e = np.hypot(*(B(t) @ c - p).T)
    if e.max() <= TOL or len(p) < 14: return [c]
    m = len(p) // 2; w = min(m, 7)
    tm = unit(p[m + w - 1] - p[m - w])
    return ajusta(p[:m + 1], t0, -tm) + ajusta(p[m:], tm, t1)


def cruza(p, u, q, v):
    """Encontro das retas p + s·u e q + r·v."""
    s = np.linalg.solve(np.stack([u, -v], 1), q - p)[0]
    return p + s * u


def main():
    g = np.asarray(Image.open(SRC).convert("L"), float) / 255
    # maior contorno primeiro na ordem de CANTOS: associa pelo canto mais próximo
    cs = contornos(g)
    caminhos = []
    for cantos in CANTOS:
        c = min(cs, key=lambda c: sum(np.hypot(*(c - k).T).min() for k in cantos))
        ix = sorted(int(np.hypot(*(c - k).T).argmin()) for k in cantos)
        c = np.roll(c, -ix[0], 0); ix = [i - ix[0] for i in ix] + [len(c)]
        c = np.vstack([c, c[:1]])
        trechos = []
        for a, b in zip(ix, ix[1:]):
            p = c[a:b + 1]
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            trechos.append(ajusta(p[(d > APARA) & (d < d[-1] - APARA)]))
        # canto = encontro das tangentes dos dois trechos vizinhos
        pontas = []
        for i, t in enumerate(trechos):
            ant = trechos[i - 1][-1]; v = ant[3] - ant[2]; u = t[0][0] - t[0][1]
            pontas.append(cruza(t[0][0], u / np.hypot(*u), ant[3], v / np.hypot(*v)))
        caminhos.append((pontas, trechos))
    f = lambda p: f"{p[0]:.2f} {p[1]:.2f}"
    d = ""
    for pontas, trechos in caminhos:
        d += f"M{f(pontas[0])}"
        for i, t in enumerate(trechos):
            d += f"L{f(t[0][0])}" + "".join(f"C{f(c[1])} {f(c[2])} {f(c[3])}" for c in t) + (f"L{f(pontas[i + 1])}" if i + 1 < len(pontas) else "")
        d += "Z"
    todos = np.vstack([np.vstack(p) for p, _ in caminhos] + [c for _, t in caminhos for s in t for c in s])
    # a mesma moldura do PNG recortado: 231 × 162
    x0, y0 = todos.min(0) - 1; x1, y1 = todos.max(0) + 1
    DST.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.2f} {y0:.2f} {x1 - x0:.2f} {y1 - y0:.2f}" width="{(x1 - x0) * 4:.0f}" height="{(y1 - y0) * 4:.0f}"><path fill="#fff" d="{d}"/></svg>\n', "utf-8")
    print(DST.name, len(d), "caracteres,", sum(len(s) for _, t in caminhos for s in t), "curvas")

    # Comparação: a silhueta vetorial, desenhada na mesma grade, contra a original
    S = 8; H, W = g.shape
    im = Image.new("L", (W * S, H * S)); dr = ImageDraw.Draw(im)
    for pontas, trechos in caminhos:
        poly = []
        for k, t in zip(pontas, trechos):
            poly.append(k)
            for c in t: poly.extend(B(np.linspace(0, 1, 40)) @ c)
        dr.polygon([(float(x * S), float(y * S)) for x, y in poly], fill=255)
    v = np.asarray(im, float) / 255
    cob = v.reshape(H, S, W, S).mean((1, 3))
    a, b = g > 0.5, cob > 0.5
    print(f"sobreposicao (IoU): {(a & b).sum() / (a | b).sum():.4f} · pixels diferentes: {(a ^ b).sum()} de {a.sum()} · area original {g.sum():.0f}, vetor {cob.sum():.0f} · maior diferença de cobertura {abs(cob - g).max():.2f}")
    if len(sys.argv) > 1:
        o = np.asarray(Image.fromarray((g * 255).astype("uint8")).resize((W * S, H * S), Image.BICUBIC), float) / 255
        rgb = np.stack([o, v, o], 2)  # verde: só no vetor · magenta: só no original · branco: nos dois
        Image.fromarray((rgb * 255).astype("uint8")).crop((50 * S, 74 * S, 288 * S, 242 * S)).save(pathlib.Path(sys.argv[1]) / "logo-silhuetas-sobrepostas.png")


if __name__ == "__main__":
    main()
