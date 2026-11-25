"""Awakenz titan: torso. Origin = hip pivot (base of the abdomen). Front = Blender -Y (DCL +Z).
Separate meshes: boss_torso (body), core_chest (core_emissive), vent_l (+X, boss left), vent_r (-X).
The hydraulic column below the origin drops into the legs' U-shaped pelvis in the dormant pose.
Run in Blender: exec(open(r'<repo>/assets/source/boss_torso.py').read())
"""
import importlib
import math
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_boss_torso')
P = A.Part('boss_torso')

# hydraulic column and collar
P.cyl(0.7, 2.0, (0, 0, -0.8), mat='boss_metal_dark')
P.cyl(0.9, 0.3, (0, 0, 0.1), mat='boss_trim')
# segmented abdomen
for i, z in enumerate((0.45, 0.95, 1.45)):
    mid = i == 1
    P.box((2.0 if mid else 2.2, 1.6 if mid else 1.8, 0.46), (0, 0, z),
          mat='boss_metal_dark' if mid else 'boss_metal', bevel=0.06)
# chest block (z 1.7 .. 5.1)
P.frustum((3.6, 2.6), (5.4, 3.2), 3.4, (0, 0, 3.4), mat='boss_metal', bevel=0.15, top_offset=(0, 0.1))
for s in (1, -1):
    # pectoral plates
    P.box((2.0, 0.3, 1.6), (1.3 * s, -1.55, 4.0), (-8, 0, -6 * s), 'boss_metal', bevel=0.05)
    P.rivets([(1.3 * s + dx, -1.72, z) for dx in (-0.8, 0.8) for z in (3.4, 4.0, 4.6)], rot=(90, 0, 0))
    # side armour plates with ribs
    P.box((0.3, 2.6, 2.4), (2.4 * s, 0.05, 3.5), (0, 10 * s, 0), 'boss_metal_dark', bevel=0.06)
    for z in (2.7, 3.5, 4.3):
        P.box((0.15, 2.4, 0.18), (2.58 * s, 0.05, z), (0, 10 * s, 0), 'boss_trim')
    # shoulder sockets (arm pivots sit at x = +-3.3, z = 4.4)
    P.cyl(0.85, 1.0, (2.9 * s, 0, 4.4), (0, 90, 0), 'boss_metal_dark')
    P.cyl(0.95, 0.15, (3.35 * s, 0, 4.4), (0, 90, 0), 'boss_trim')
    # ledge under each back vent (the vent plate the player stands on)
    P.box((1.8, 1.0, 0.2), (1.15 * s, 2.3, 2.3), mat='boss_trim', bevel=0.03)
# chest core socket housing with a rivet ring
P.cyl(1.0, 0.5, (0, -1.5, 3.1), (90, 0, 0), 'boss_metal_dark')
P.cyl(0.82, 0.55, (0, -1.55, 3.1), (90, 0, 0), 'boss_trim')
P.rivets([(0.92 * math.cos(math.radians(a * 45 + 22.5)), -1.78, 3.1 + 0.92 * math.sin(math.radians(a * 45 + 22.5)))
          for a in range(8)], rot=(90, 0, 0))
# shoulder deck (climb route top), neck socket, collar guard
P.box((5.0, 2.8, 0.2), (0, 0.1, 5.2), mat='boss_trim', bevel=0.04)
P.cyl(0.75, 0.5, (0, 0, 5.45), mat='boss_metal_dark')
P.box((3.4, 0.6, 1.2), (0, 1.5, 5.75), (-15, 0, 0), 'boss_metal', bevel=0.08)
# back plate and spine ridge
P.box((4.2, 0.4, 2.8), (0, 1.55, 3.4), mat='boss_metal_dark', bevel=0.08)
for z in (2.2, 3.0, 3.8, 4.6):
    P.frustum((0.5, 0.6), (0.3, 0.4), 0.5, (0, 1.95, z), mat='boss_trim', bevel=0.03)
P.rivets([(x, 1.78, z) for x in (-1.95, 1.95) for z in (2.2, 3.4, 4.6)], rot=(90, 0, 0))
body = P.to_object(A.coll(scn))

# emissive chest core (own material so the scene can recolour it)
C = A.Part('core_chest')
C.cyl(0.6, 0.4, (0, -1.7, 3.1), (90, 0, 0), 'core_emissive', n=16)
C.cyl(0.6, 0.25, (0, -2.02, 3.1), (90, 0, 0), 'core_emissive', n=16, r2=0.32)
core = C.to_object(A.coll(scn))

# back vents: separate meshes so the scene can hide/swap them when broken
vents = []
for name, s in (('vent_l', 1), ('vent_r', -1)):
    V = A.Part(name)
    x = 1.15 * s
    V.box((1.6, 0.8, 1.8), (x, 2.05, 3.4), mat='boss_metal', bevel=0.08)
    V.box((1.3, 0.1, 1.5), (x, 2.42, 3.4), mat='vent_grille')
    for z in (2.85, 3.13, 3.4, 3.67, 3.95):
        V.box((1.32, 0.14, 0.1), (x, 2.48, z), (-20, 0, 0), 'boss_metal_dark')
    V.cyl(0.25, 0.5, (x, 2.0, 4.45), mat='boss_metal_dark', n=10)
    vents.append(V.to_object(A.coll(scn)))

objs = [body, core] + vents
result = {'tris': {o.name: A.tris(o) for o in objs}}
