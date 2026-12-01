"""Crisp web images: full = Lightroom original untouched; thumbs = 640w + 1280w WebP,
Lanczos downscale + light unsharp mask (restores edge contrast lost in resizing)."""
import sys, shutil
from pathlib import Path
from PIL import Image, ImageFilter
src, album = Path(sys.argv[1]), Path(sys.argv[2])
(album/'full').mkdir(parents=True, exist_ok=True); (album/'thumb').mkdir(exist_ok=True)
for f in sorted(src.glob('*.jpg')):
    shutil.copy2(f, album/'full'/f.name)              # no recompression
    im = Image.open(f).convert('RGB')
    for w in (640, 1280):
        if im.width <= w: continue
        t = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        t = t.filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=2))
        t.save(album/'thumb'/f'{f.stem}-{w}.webp', 'WEBP', quality=82, method=6)
    print(f.name)
