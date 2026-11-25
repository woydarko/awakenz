"""Awakenz arena: chargeable pylon. Origin = base centre on the floor. ~5.6 m tall.
Separate meshes: arena_pylon (body), pylon_core (charge rings + crystal, material pylon_emissive).
Run in Blender: exec(open(r'<repo>/assets/source/arena_pylon.py').read())
"""
import importlib
import math
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_arena_pylon')
P = A.Part('arena_pylon')
P.cyl(1.4, 0.5, (0, 0, 0.25), mat='arena_trim', n=8, bevel=0.05)
P.cyl(1.1, 0.3, (0, 0, 0.65), mat='arena_steel', n=8)
P.frustum((1.0, 1.0), (0.6, 0.6), 3.4, (0, 0, 2.5), mat='arena_trim', bevel=0.06)
for a in (0, 120, 240):
    r = math.radians(a)
    P.box((0.15, 0.9, 2.6), (0.62 * math.sin(r), -0.62 * math.cos(r), 2.1), (0, 0, a), 'arena_steel', bevel=0.03)
P.cyl(0.8, 0.3, (0, 0, 4.35), mat='arena_trim', n=8, bevel=0.04)
for a in (45, 135, 225, 315):
    r = math.radians(a)
    P.box((0.15, 0.15, 1.0), (0.6 * math.sin(r), -0.6 * math.cos(r), 4.9), (12 * math.cos(r), 12 * math.sin(r), 0),
          'arena_steel')
P.rivets([(1.25 * math.sin(math.radians(a)), -1.25 * math.cos(math.radians(a)), 0.52) for a in range(0, 360, 45)], mat='arena_steel')
body = P.to_object(A.coll(scn))

C = A.Part('pylon_core')
for z in (1.6, 2.6, 3.6):
    C.cyl(0.78 - 0.1 * (z - 1.6), 0.1, (0, 0, z), mat='pylon_emissive', n=16)
C.cyl(0.45, 0.7, (0, 0, 5.25), mat='pylon_emissive', n=4, r2=0.0)
C.cyl(0.45, 0.7, (0, 0, 4.55), (180, 0, 0), 'pylon_emissive', n=4, r2=0.0)
core = C.to_object(A.coll(scn))

objs = [body, core]
result = {'tris': {o.name: A.tris(o) for o in objs}}
