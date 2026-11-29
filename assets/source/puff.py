# Soft round particle sprite for steam, smoke, dust and the head-core aura: white, alpha falls off from the centre.
# Run: python assets/source/puff.py  ->  images/puff.png (128x128, power of two)
from pathlib import Path

from PIL import Image

N = 128
img = Image.new("RGBA", (N, N))
px = img.load()
for y in range(N):
    for x in range(N):
        r = (((x + 0.5 - N / 2) ** 2 + (y + 0.5 - N / 2) ** 2) ** 0.5) / (N / 2)
        a = max(0.0, 1.0 - r) ** 1.8
        px[x, y] = (255, 255, 255, round(255 * a))
out = Path(__file__).resolve().parents[2] / "images" / "puff.png"
img.save(out)
print(out)
