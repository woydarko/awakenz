"""Build one Awakenz asset script in Blender without the UI (no BlenderMCP needed).

  blender -b --factory-startup -P assets/source/headless.py -- <asset_script.py> <out.glb>

Run from the repo root. awk_common.build_scene shows a new scene in the window, which background mode has not
got, so this driver patches it to reuse the startup scene (renamed) and then calls the normal export.
"""
import os
import sys

import bpy

REPO = os.getcwd()
os.environ.setdefault('AWK_REPO', REPO)
sys.path.insert(0, os.path.join(REPO, 'assets', 'source'))
import awk_common as A  # noqa: E402


def build_scene(name):
    scn = bpy.context.scene
    for o in list(scn.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(scn.collection.children):
        scn.collection.children.unlink(c)
    scn.name = name
    scn.unit_settings.system = 'METRIC'
    scn.collection.children.link(bpy.data.collections.new(name))
    return scn


A.build_scene = build_scene
script, out = sys.argv[sys.argv.index('--') + 1:][:2]
ns = {'__name__': '__awk__'}
exec(open(os.path.join(REPO, 'assets', 'source', script), encoding='utf-8').read(), ns)
print('AWK_RESULT', ns.get('result'), A.finish(bpy.context.scene.name, out))
