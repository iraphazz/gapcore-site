"""Converte as capturas brutas (capture.py) para a landing: AVIF + WebP em 1600 e 2880 px, e o vídeo do Kanban.

Saída: public/media/platform/<tema>/<tela>-<largura>.{avif,webp} e public/media/platform/kanban.{mp4,webm} + kanban-poster.webp
"""
import os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get("PLATFORM_RAW", r"C:\Users\rapha\Downloads\Gapcorev2\platform-local\capturas\raw")
DST = os.path.join(HERE, "..", "..", "public", "media", "platform")
SCREENS = ["home", "crm-negociacoes", "crm-contatos", "crm-empresas", "crm-relatorios", "crm-integracoes", "crm-ia-respostas"]
WIDTHS = [1600, 2880]

def stills():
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
                sa, sw = os.path.getsize(base + ".avif"), os.path.getsize(base + ".webp")
                total += sa
                print(f"{theme}/{name}-{w}: avif {sa//1024} KB, webp {sw//1024} KB")
    print("total AVIF:", total // 1024, "KB")

def video():
    src = os.path.join(RAW, "drag", "%04d.jpg")
    mp4, webm = os.path.join(DST, "kanban.mp4"), os.path.join(DST, "kanban.webm")
    vf = "scale=1920:-2:flags=lanczos,format=yuv420p"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", src, "-vf", vf, "-c:v", "libx264", "-preset", "slow",
                    "-crf", "23", "-movflags", "+faststart", "-an", mp4], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", src, "-vf", vf, "-c:v", "libvpx-vp9", "-b:v", "0",
                    "-crf", "36", "-row-mt", "1", "-an", webm], check=True)
    first = sorted(os.listdir(os.path.join(RAW, "drag")))[0]
    Image.open(os.path.join(RAW, "drag", first)).convert("RGB").resize((1920, 1200), Image.LANCZOS).save(os.path.join(DST, "kanban-poster.webp"), quality=78, method=6)
    for f in (mp4, webm, os.path.join(DST, "kanban-poster.webp")):
        print(os.path.basename(f), os.path.getsize(f) // 1024, "KB")

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("all", "stills"): stills()
    if what in ("all", "video"): video()
