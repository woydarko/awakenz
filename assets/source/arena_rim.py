"""Awakenz arena: one rim segment. Origin = ARENA CENTRE (not the segment), so 12 copies at the same position
with DCL Y rotation 0, 30, ..., 330 degrees close the ring. Segment spans -15..+15 degrees around Blender -Y
(DCL +Z); inner radius 18.0 m, outer 18.8 m, wall top 1.25 m. One buttress at the -15 degree edge.
Run in Blender: exec(open(r'<repo>/assets/source/arena_rim.py').read())
"""
import importlib
import math
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402

importlib.reload(A)

scn = A.build_scene('awk_arena_rim')
P = A.Part('arena_rim')
P.arc(18.0, 18.8, 0.0, 1.0, -15, 15, 6, 'arena_steel')
P.arc(17.9, 18.9, 1.0, 1.25, -15, 15, 6, 'arena_trim')
P.arc(17.95, 18.0, 0.55, 0.7, -15, 15, 6, 'rim_emissive')
a = math.radians(-15)
P.box((0.6, 1.2, 1.8), (19.1 * math.sin(a), -19.1 * math.cos(a), 0.9), (0, 0, -15), 'arena_trim', bevel=0.05)
P.box((0.3, 0.3, 0.12), (19.1 * math.sin(a), -19.1 * math.cos(a), 1.86), (0, 0, -15), 'rim_emissive')
rim = P.to_object(A.coll(scn))

result = {'tris': A.tris(rim)}
