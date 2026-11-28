"""Awakenz engine yard wrecks: dead titans from before AUGUR ("So did the others"). Imports one boss part GLB and
re-exports it with every glowing material swapped for a dead dark core, so the wreck never looks alive.
Build headless (part = boss GLB name without extension), from the repo root in bash:
  AWK_WRECK=boss_head blender -b --factory-startup -P assets/source/headless.py -- yard_wrecks.py wreck_head.glb
"""
import os

import bpy

import awk_common as A

part = os.environ['AWK_WRECK']
scn = A.build_scene('awk_' + part.replace('boss', 'wreck'))
c = A.coll(scn)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=A.MODELS + '\\' + part + '.glb')
dead = A.material('dead_core')
tris = 0
for o in set(bpy.data.objects) - before:
    for cl in list(o.users_collection):
        cl.objects.unlink(o)
    c.objects.link(o)
    if o.type != 'MESH':
        continue
    for slot in o.material_slots:
        m = slot.material
        tree = m.node_tree if m is not None else None
        p = next((n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if tree else None
        if p is not None and p.inputs['Emission Strength'].default_value > 0 and any(p.inputs['Emission Color'].default_value[:3]):
            slot.material = dead
    tris += A.tris(o)
result = {'tris': tris}
