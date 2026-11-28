"""Awakenz Spark: the player's arc drone. Floats beside the player and fires the bolts from its lens.
Origin = body centre. Faces DCL +Z (Blender -Y), so the lens is at the front. ~0.55 m wide, ~0.4 m long.
Separate meshes: drone_spark (hull), drone_lens (lens + thruster glow, material core_emissive) so the scene can
flash the glow. No colliders (it must never block the player or the bolts' pointer ray).
Build headless: blender -b --factory-startup -P assets/source/headless.py -- drone_spark.py drone_spark.glb
"""
import importlib
import os
import sys

sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_drone_spark')
H = A.Part('drone_spark')
# hex hull along the aim axis, a lens hood in front and a tapered tail cap
H.cyl(0.15, 0.26, (0, 0, 0), (90, 0, 0), 'boss_trim', n=6, bevel=0.015)
H.cyl(0.11, 0.07, (0, -0.16, 0), (90, 0, 0), 'boss_metal', n=12)
H.cyl(0.12, 0.08, (0, 0.17, 0), (90, 0, 0), 'boss_metal_dark', n=6, r2=0.06)
# side thruster pods on short struts
for sx in (-1, 1):
    H.box((0.08, 0.05, 0.03), (0.17 * sx, 0, 0), mat='boss_metal_dark')
    H.cyl(0.055, 0.2, (0.25 * sx, 0.01, 0), (90, 0, 0), 'boss_metal', n=8, bevel=0.01)
# dorsal fin + antenna
H.box((0.02, 0.16, 0.08), (0, 0.04, 0.17), mat='boss_metal_dark')
H.cyl(0.008, 0.12, (0, 0.08, 0.26), mat='boss_trim', n=4)
hull = H.to_object(A.coll(scn))

L = A.Part('drone_lens')
L.cyl(0.075, 0.03, (0, -0.2, 0), (90, 0, 0), 'core_emissive', n=12)
for sx in (-1, 1):
    L.cyl(0.035, 0.02, (0.25 * sx, 0.115, 0), (90, 0, 0), 'core_emissive', n=8)
L.box((0.01, 0.1, 0.012), (0, -0.02, 0.152), mat='seam_emissive')
lens = L.to_object(A.coll(scn))

objs = [hull, lens]
result = {'tris': {o.name: A.tris(o) for o in objs}}
