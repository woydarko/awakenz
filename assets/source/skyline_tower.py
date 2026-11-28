"""Awakenz arena: skyline prop, an industrial cooling stack (~19 m). Origin = base centre on the floor.
Warning lights use warning_emissive (#FF5A36). Meant for the scene corners outside the arena rim.
Run in Blender: exec(open(r'<repo>/assets/source/skyline_tower.py').read())
"""
import importlib
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_skyline_tower')
P = A.Part('skyline_tower')
P.box((4.0, 4.0, 2.0), (0, 0, 1.0), mat='arena_steel', bevel=0.1)
P.cyl(1.4, 16.0, (0, 0, 10.0), mat='arena_trim', n=12, r2=1.1)
for z in (6.0, 12.0, 17.0):
    P.cyl(1.6 - 0.02 * z, 0.4, (0, 0, z), mat='arena_steel', n=12)
P.cyl(2.2, 0.3, (0, 0, 14.0), mat='arena_trim', n=12)
P.cyl(1.3, 1.0, (0, 0, 18.5), mat='arena_steel', n=12)
for sx in (1, -1):
    for sy in (1, -1):
        P.box((0.3, 0.3, 12.0), (1.5 * sx, 1.5 * sy, 7.5), (4 * sy, -4 * sx, 0), 'arena_steel')
        P.box((0.25, 0.25, 0.25), (0.95 * sx, 0.95 * sy, 19.1), mat='warning_emissive')
tower = P.to_object(A.coll(scn))

result = {'tris': A.tris(tower)}
