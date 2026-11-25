"""Awakenz titan: head. Origin = neck pivot. Front = Blender -Y (DCL +Z).
Separate meshes: boss_head (body; eyes use eye_emissive), core_head (core_emissive, final-blow socket on the crest).
Run in Blender: exec(open(r'<repo>/assets/source/boss_head.py').read())
"""
import importlib
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_boss_head')
P = A.Part('boss_head')

# neck with rings
P.cyl(0.55, 0.8, (0, 0, 0.35), mat='boss_metal_dark', n=12)
for z in (0.2, 0.5):
    P.cyl(0.62, 0.08, (0, 0, z), mat='boss_trim', n=12)
# skull, jaw, brow
P.frustum((1.8, 2.0), (2.2, 2.2), 1.6, (0, 0.1, 1.5), mat='boss_metal', bevel=0.12)
P.box((1.9, 0.35, 0.9), (0, -1.05, 1.15), (15, 0, 0), 'boss_metal', bevel=0.05)
P.box((1.6, 0.12, 0.1), (0, -1.25, 0.95), (15, 0, 0), 'boss_metal_dark')
P.box((2.3, 0.6, 0.35), (0, -0.95, 2.05), (-10, 0, 0), 'boss_trim', bevel=0.05)
# eye slit recess and eyes
P.box((1.6, 0.1, 0.32), (0, -1.03, 1.68), mat='vent_grille')
for s in (1, -1):
    P.box((0.55, 0.12, 0.14), (0.45 * s, -1.08, 1.68), (0, 0, -8 * s), 'eye_emissive')
    # side sensor drums and antenna
    P.cyl(0.3, 0.4, (1.15 * s, 0.1, 1.5), (0, 90, 0), 'boss_metal_dark', n=12)
    P.cyl(0.05, 1.2, (1.2 * s, 0.45, 2.45), (-20, 0, 0), 'boss_trim', n=6)
# crest with the head-core housing
P.box((0.9, 1.6, 0.6), (0, 0.1, 2.55), mat='boss_metal', bevel=0.08)
P.cyl(0.42, 0.3, (0, -0.72, 2.6), (90, 0, 0), 'boss_metal_dark', n=12)
# rear cooling fins
for x in (-0.4, 0, 0.4):
    P.box((0.1, 1.0, 0.8), (x, 0.95, 1.5), mat='boss_metal_dark')
body = P.to_object(A.coll(scn))

C = A.Part('core_head')
C.cyl(0.3, 0.25, (0, -0.85, 2.6), (90, 0, 0), 'core_emissive', n=12)
C.cyl(0.3, 0.15, (0, -1.05, 2.6), (90, 0, 0), 'core_emissive', n=12, r2=0.15)
core = C.to_object(A.coll(scn))

objs = [body, core]
result = {'tris': {o.name: A.tris(o) for o in objs}}
