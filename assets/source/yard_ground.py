"""Awakenz engine yard ground: steel deck plates over the whole 48 x 48 m scene outside the arena disc, so the
default grass never shows. Origin = ARENA CENTRE (DCL 24, 0, 24). Tiles 4 x 4 m with 0.12 m dark gaps; tiles that
sit fully inside the arena floor (r < 17.5) are skipped. Tops at y 0.015 / 0.005, under the arena floor (y 0.02).
Build headless: blender -b --factory-startup -P assets/source/headless.py -- yard_ground.py yard_ground.glb
"""
import math

import awk_common as A

HALF = float(__import__('os').environ.get('AWK_YARD_HALF', '24'))  # 56 for the 7 x 7 parcel scene (112 m)
N = int(HALF * 2 / 4)
scn = A.build_scene('awk_yard_ground')
P = A.Part('yard_ground')
P.box((HALF * 2, HALF * 2, 0.02), (0, 0, -0.005), mat='yard_base')
for i in range(N):
    for j in range(N):
        x, y = -HALF + 2 + 4 * i, -HALF + 2 + 4 * j
        far = max(math.hypot(x + sx, y + sy) for sx in (-2, 2) for sy in (-2, 2))
        if far < 17.5:
            continue
        # a few hazard-striped plates in the corners and along the spawn approach (DCL -Z = Blender +Y)
        stripe = (18 < abs(x) < 26 and 18 < abs(y) < 26) or (abs(x) <= 2 and 16 < y < 30)
        P.box((3.88, 3.88, 0.02), (x, y, 0.005), mat='hazard_paint' if stripe and (i + j) % 2 == 0 else 'yard_plate')
g = P.to_object(A.coll(scn))
result = {'tris': A.tris(g)}
