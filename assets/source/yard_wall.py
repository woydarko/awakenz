"""Awakenz engine yard: one perimeter wall module (12 m wide, 9.6 m tall). Tile 4 per scene edge.
Origin = base centre of the INNER face; the body runs 1.2 m outward (Blender +Y = DCL -Z), ribs, pipes and the light
strip face inward (Blender -Y = DCL +Z). Place with the origin 1.2 m inside the scene edge so the body stays in bounds.
Build headless: blender -b --factory-startup -P assets/source/headless.py -- yard_wall.py yard_wall.glb
"""
import awk_common as A

scn = A.build_scene('awk_yard_wall')
P = A.Part('yard_wall')
W, H, T = 12.0, 9.0, 1.2
# body + cap
P.box((W, T, H), (0, T / 2, H / 2), mat='boss_metal_dark')
P.box((W + 0.02, T + 0.5, 0.45), (0, T / 2 - 0.25, H + 0.2), mat='arena_trim', bevel=0.06)
# armour plates, two rows of two, bevelled so they catch light
for x in (-3.0, 3.0):
    for z in (2.2, 5.6):
        P.box((5.4, 0.16, 2.7), (x, -0.08, z), mat='boss_metal', bevel=0.07)
        P.rivets([(x + dx, -0.17, z + dz) for dx in (-2.4, 2.4) for dz in (-1.1, 1.1)], rot=(90, 0, 0))
# ribs at the module edge and the middle (the next module supplies the other edge)
for x in (-6.0, 0.0):
    P.frustum((1.3, 1.8), (0.8, 0.9), 9.6, (x, -0.55, 4.8), mat='boss_metal', bevel=0.05, top_offset=(0, 0.35))
    P.box((0.5, 0.1, 0.5), (x, -1.0, 8.6), mat='warning_emissive')
# glowing seam under the cap, two service pipes near the floor with brackets
P.box((W - 0.4, 0.08, 0.14), (0, -0.05, 8.2), mat='seam_emissive')
for z, r in ((0.9, 0.26), (1.55, 0.18)):
    P.cyl(r, W - 0.3, (0, -0.42, z), (0, 90, 0), mat='boss_trim_worn', n=10)
for x in (-4.5, -1.5, 1.5, 4.5):
    P.box((0.2, 0.55, 1.2), (x, -0.25, 1.2), mat='boss_trim')
# hazard band at the foot
for i in range(12):
    P.box((0.45, 0.06, 0.35), (-5.5 + i, -0.04, 0.25), (0, 20, 0), mat='hazard_paint' if i % 2 == 0 else 'vent_grille')
wall = P.to_object(A.coll(scn))
result = {'tris': A.tris(wall)}
