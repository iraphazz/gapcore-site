"""Capturas do World (capture.py) para a landing: AVIF + WebP em 1600 e 2880 px, e os dados do globo ilustrado.

Saída: public/media/world/<tema>/<tela>-<largura>.{avif,webp}
"""
import os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get("WORLD_RAW", r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas\world")
DST = os.path.join(HERE, "..", "..", "public", "media", "world")
SCREENS = ["w-brasil", "w-estado", "w-cidade", "w-comercios", "w-centro", "w-detalhe", "crm-world-kanban"]
WIDTHS = [1600, 2880]
SCREENS = sys.argv[1:] or SCREENS  # py tools/world/encode.py crm-world-kanban: só essa tela

total = 0
for theme in ("night", "sunrise"):
    os.makedirs(os.path.join(DST, theme), exist_ok=True)
    for name in SCREENS:
        im = Image.open(os.path.join(RAW, theme, name + ".png")).convert("RGB")
        for w in WIDTHS:
            r = im if im.width == w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            base = os.path.join(DST, theme, f"{name}-{w}")
            r.save(base + ".avif", quality=58, speed=4)
            r.save(base + ".webp", quality=80, method=6)
            total += os.path.getsize(base + ".avif")
            print(f"{theme}/{name}-{w}: avif {os.path.getsize(base + '.avif')//1024} KB, webp {os.path.getsize(base + '.webp')//1024} KB")
print("total AVIF:", total // 1024, "KB")
