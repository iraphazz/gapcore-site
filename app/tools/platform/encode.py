"""Converte as capturas brutas (capture.py) para a landing: AVIF + WebP em 1600 e 2880 px, e os 6 vídeos da seção.

Saída: public/media/platform/<tema>/<tela>-<largura>.{avif,webp} e public/media/platform/videos/<tema>/<id>-<desk|mob>.{webm,mp4,webp}
Uso: py encode.py [all|stills|videos] [ids] [night|sunrise]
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

# ── Vídeos da seção (record.py) ──
TEMAS = ["dashboard", "negociacoes", "empresas", "relatorios", "integracoes", "ia"]
VIDEO = os.path.join(RAW, "..", "video")
FADE = 0.5
# Enquadramento fixo do celular, 10:9, em px da captura 2×: x, y, largura (altura = largura × 0,9). Com "-mob", o arquivo
# é a gravação do layout responsivo; sem, um recorte da gravação grande.
RECORTES = {"dashboard": ("", 240, 376, 1280), "negociacoes": ("", 880, 480, 1280), "integracoes": ("", 240, 640, 1280),
            "empresas": ("-mob", 0, 0, 1200), "relatorios": ("-mob", 0, 480, 1200), "ia": ("-mob", 0, 750, 1200)}
# AV1 (SVT) no WebM e H.264 no MP4 de reserva
CRF = {"desk": (29, 22), "mob": (30, 23)}

def videos(ids, temas):
    """Emenda da repetição: os últimos 0,5 s viram uma fusão com os primeiros 0,5 s, e o arquivo começa logo depois deles."""
    for theme in temas:
        out = os.path.join(DST, "videos", theme); os.makedirs(out, exist_ok=True)
        for tid in ids:
            for variant in ("desk", "mob"):
                suf, x, y, w = RECORTES[tid] if variant == "mob" else ("", 0, 0, 0)
                src = os.path.join(VIDEO, f"{theme}-{tid}{suf}.mkv")
                dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout)
                pre = f"crop={w}:{round(w * 0.9)}:{x}:{y},scale=960:864:flags=lanczos" if variant == "mob" else "scale=1920:1200:flags=lanczos"
                g = (f"[0:v]{pre},fps=30,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,split[a][b];[a]trim={FADE}:{dur},setpts=PTS-STARTPTS[a1];[b]trim=0:{FADE},setpts=PTS-STARTPTS[b1];"
                     f"[a1][b1]xfade=transition=fade:duration={FADE}:offset={dur - 2 * FADE:.4f},format=yuv420p[v]")
                base = os.path.join(out, f"{tid}-{variant}")
                av1, h264 = CRF[variant]
                color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
                run = lambda *a: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-filter_complex", g, "-map", "[v]", "-an", *color, *a], check=True, stderr=subprocess.DEVNULL if "libsvtav1" in a else None)
                run("-c:v", "libsvtav1", "-preset", "4", "-crf", str(av1), "-g", "300", base + ".webm")
                run("-c:v", "libx264", "-preset", "slow", "-crf", str(h264), "-profile:v", "high", "-movflags", "+faststart", base + ".mp4")
                # o poster sai do próprio vídeo: é o primeiro quadro, com a mesma cor
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", base + ".mp4", "-frames:v", "1", base + ".png"], check=True)
                Image.open(base + ".png").convert("RGB").save(base + ".webp", quality=80, method=6); os.remove(base + ".png")
                kb = lambda e: os.path.getsize(base + e) // 1024
                print(f"{theme}/{tid}-{variant}: {dur - FADE:.1f} s, webm {kb('.webm')} KB, mp4 {kb('.mp4')} KB, poster {kb('.webp')} KB", flush=True)

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("all", "stills"): stills()
    if what in ("all", "videos"):
        videos(sys.argv[2].split(",") if len(sys.argv) > 2 else TEMAS, [sys.argv[3]] if len(sys.argv) > 3 else ["night", "sunrise"])
