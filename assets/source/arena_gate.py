"""Awakenz arena: entrance gate. Origin = base centre on the floor; the player walks through along Blender Y
(DCL Z). Clear opening 5.6 m wide x 7.9 m tall. Emissive strips use gate_emissive.
Run in Blender: exec(open(r'<repo>/assets/source/arena_gate.py').read())
"""
import importlib
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_arena_gate')
P = A.Part('arena_gate')
for s in (1, -1):
    P.box((2.2, 2.4, 0.6), (3.6 * s, 0, 0.3), mat='arena_steel', bevel=0.06)
    P.box((1.6, 1.8, 8.0), (3.6 * s, 0, 4.0), mat='arena_trim', bevel=0.1)
    P.box((0.08, 0.3, 6.5), (2.77 * s, 0, 3.8), mat='gate_emissive')
    for y in (-0.92, 0.92):
        for z in (1.5, 3.5, 5.5):
            P.box((1.0, 0.12, 0.35), (3.6 * s, y, z), mat='arena_steel', bevel=0.02)
P.box((9.4, 2.0, 1.4), (0, 0, 8.6), mat='arena_trim', bevel=0.1)
P.frustum((7.0, 1.4), (5.0, 1.0), 0.8, (0, 0, 9.7), mat='arena_steel', bevel=0.05)
for y in (-1.02, 1.02):
    P.box((5.6, 0.1, 0.25), (0, y, 8.2), mat='gate_emissive')
    P.rivets([(x, y, 9.0) for x in (-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2)], rot=(90, 0, 0), mat='arena_steel')
gate = P.to_object(A.coll(scn))

result = {'tris': A.tris(gate)}
