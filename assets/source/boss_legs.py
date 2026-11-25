"""Awakenz titan: legs and pelvis. Origin = base centre on the floor. Front = Blender -Y (DCL +Z).
Boss left = Blender +X (DCL -X). Pelvis is a U shape so the torso can sink into it in the dormant pose.
Run in Blender: exec(open(r'<repo>/assets/source/boss_legs.py').read())
"""
import importlib
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_boss_legs')
P = A.Part('boss_legs')

for s in (1, -1):
    x = 2.2 * s
    # foot, toe, heel
    P.box((2.4, 3.4, 0.8), (x, -0.4, 0.4), mat='boss_metal', bevel=0.12)
    P.box((2.2, 0.9, 0.5), (x, -2.25, 0.3), (-15, 0, 0), mat='boss_trim', bevel=0.08)
    P.box((1.6, 0.8, 0.7), (x, 1.55, 0.45), mat='boss_metal_dark', bevel=0.06)
    P.rivets([(x + dx, -0.4 + dy, 0.83) for dx in (-0.95, 0.95) for dy in (-1.4, -0.5, 0.4, 1.3)])
    # ankle
    P.cyl(0.6, 1.6, (x, 0, 1.2), (0, 90, 0), 'boss_metal_dark')
    # shin with front guard and pistons
    P.frustum((1.3, 1.3), (1.6, 1.7), 2.6, (x, -0.2, 2.5), mat='boss_metal', bevel=0.08)
    P.box((1.4, 0.3, 2.2), (x, -1.1, 2.6), (8, 0, 0), 'boss_trim', bevel=0.05)
    P.rivets([(x + dx, -1.3, z) for dx in (-0.5, 0.5) for z in (1.8, 2.6, 3.4)], rot=(90, 0, 0))
    for dx in (-0.55, 0.55):
        P.cyl(0.16, 2.4, (x + dx, 0.85, 2.5), mat='boss_metal_dark', n=10)
    # knee joint and knee ledge (climb route step)
    P.cyl(0.75, 1.7, (x, -0.3, 4.0), (0, 90, 0), 'boss_metal_dark')
    P.box((2.0, 1.8, 0.35), (x, -0.9, 4.5), mat='boss_trim', bevel=0.06)
    P.rivets([(x + dx, -0.9 + dy, 4.69) for dx in (-0.8, 0.8) for dy in (-0.7, 0.7)])
    # thigh and hip joint
    P.frustum((1.5, 1.5), (1.9, 1.9), 1.3, (1.95 * s, -0.1, 5.0), mat='boss_metal', bevel=0.08)
    P.cyl(0.8, 1.0, (1.7 * s, 0, 5.75), (0, 90, 0), 'boss_metal_dark')
    # pelvis side block, skirt plate
    P.box((1.2, 2.8, 1.0), (1.9 * s, 0, 5.7), mat='boss_metal', bevel=0.1)
    P.box((1.3, 2.9, 0.15), (1.9 * s, 0, 6.25), mat='boss_trim', bevel=0.03)
    P.box((0.3, 2.4, 1.4), (2.6 * s, 0, 5.3), (0, -10 * s, 0), 'boss_metal_dark', bevel=0.05)
    P.rivets([(2.77 * s, dy, 5.6) for dy in (-0.8, 0, 0.8)], rot=(0, 90, 0))
    # piston guides at the socket corners
    P.cyl(0.18, 1.4, (1.2 * s, -0.9, 6.1), mat='boss_metal_dark', n=10)
    P.cyl(0.18, 1.4, (1.2 * s, 0.9, 6.1), mat='boss_metal_dark', n=10)

# pelvis back block and low front plate (U-shaped socket, open centre 2.6 x 2.2)
P.box((2.6, 0.5, 1.0), (0, 1.15, 5.7), mat='boss_metal', bevel=0.08)
P.box((2.6, 0.3, 0.6), (0, -1.25, 5.45), mat='boss_metal_dark', bevel=0.05)

legs = P.to_object(A.coll(scn))
result = {'tris': A.tris(legs)}
