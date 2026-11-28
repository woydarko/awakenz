"""Awakenz arena deck detail laid on the arena floor (the floor itself stays a primitive so phase 2 can paint it red).
Origin = ARENA CENTRE. Raised 3 cm: concentric panel seams, radial seams, a bolted socket ring under the titan and a
red/black hazard ring at r 11.4-12. No colliders (visual only).
Build headless: blender -b --factory-startup -P assets/source/headless.py -- arena_deck.py arena_deck.glb
"""
import math

import awk_common as A

scn = A.build_scene('awk_arena_deck')
P = A.Part('arena_deck')
Z0, Z1 = 0.02, 0.05
for r in (4.0, 8.0, 15.0, 17.3):
    P.arc(r - 0.06, r + 0.06, Z0, Z1, 0, 360, 48, 'deck_seam')
for k in range(24):
    a = k * 15
    P.arc(11.4, 12.0, Z0, Z1 + 0.005, a, a + 7.5, 2, 'hazard_paint')
# radial seams between the pylon lines (pylons sit at 0, 90 and 270 degrees)
for k in range(12):
    a = math.radians(k * 30 + 15)
    P.box((0.08, 13.3, Z1 - Z0), (10.65 * math.sin(a), -10.65 * math.cos(a), (Z0 + Z1) / 2), (0, 0, math.degrees(a)),
          mat='deck_seam')
# bolt heads on the socket ring under the titan
P.rivets([(8.4 * math.sin(math.radians(d)), -8.4 * math.cos(math.radians(d)), Z1) for d in range(0, 360, 10)],
         r=0.12, h=0.05, mat='boss_trim')
deck = P.to_object(A.coll(scn))
result = {'tris': A.tris(deck)}
