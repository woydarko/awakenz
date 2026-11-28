"""Shared helpers for the Awakenz Blender asset scripts (run inside Blender 5.1 via BlenderMCP).

Conventions
- Blender units = metres, Z up. Exported with glTF +Y up, so DCL (x, y, z) = (-bx, bz, -by).
- Every model faces Blender -Y, which is DCL +Z (the entity's forward).
- Each asset is built in its own scene `awk_<asset>`; the owner's scenes are never touched.
- Geometry is built in one bmesh per output object and the joint/pivot sits at the world origin,
  so the exported GLB origin is the pivot.

Rebuild one asset (each step is its own BlenderMCP execute call, because bpy.context only follows a
window scene switch after the call returns):
  1. import awk_common as A; A.run('boss_legs.py')        # builds scene awk_boss_legs and shows it
  2. A.finish('awk_boss_legs', 'boss_legs.glb')           # exports that scene's collection only
  3. A.open_verify_scene()  then  A.verify_glb('boss_legs.glb')   # re-import check, two calls
  4. A.close_build_scenes() then  A.purge_build_scenes()           # back to the owner's scene, two calls
"""
import math

import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO = os.environ.get("AWK_REPO", os.getcwd())  # repo root; Blender exec() has no __file__
MODELS = REPO + r"\assets\models"


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h):
    h = h.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# name: (hex, metallic, roughness, emission strength or 0)
MATERIALS = {
    'boss_metal': ('#2B3440', 0.85, 0.45, 0),
    'boss_metal_dark': ('#1A2129', 0.75, 0.6, 0),
    'boss_trim': ('#4A5664', 0.9, 0.3, 0),
    'vent_grille': ('#11161C', 0.6, 0.7, 0),
    'core_emissive': ('#22D3EE', 0.0, 0.3, 4.0),
    'eye_emissive': ('#22D3EE', 0.0, 0.3, 4.0),
    'arena_steel': ('#1A2129', 0.8, 0.55, 0),
    'arena_trim': ('#2B3440', 0.85, 0.4, 0),
    'pylon_emissive': ('#22D3EE', 0.0, 0.3, 3.0),
    'gate_emissive': ('#22D3EE', 0.0, 0.3, 3.0),
    'rim_emissive': ('#22D3EE', 0.0, 0.3, 2.0),
    'warning_emissive': ('#FF5A36', 0.0, 0.4, 3.0),
    'boss_trim_worn': ('#6B7785', 0.7, 0.55, 0),
    'seam_emissive': ('#22D3EE', 0.0, 0.3, 2.5),
    'core_head_emissive': ('#22D3EE', 0.0, 0.3, 4.0),
    'hazard_paint': ('#C8452A', 0.2, 0.7, 0),
    'yard_plate': ('#232B35', 0.7, 0.65, 0),
    'yard_base': ('#0E1217', 0.5, 0.8, 0),
    'deck_seam': ('#3A4654', 0.85, 0.4, 0),
    'dead_core': ('#141A21', 0.6, 0.5, 0),
    'collider': ('#FF00FF', 0.0, 1.0, 0),
}


def material(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    hexc, metal, rough, emit = MATERIALS[name]
    try:
        m.use_nodes = True
    except Exception:
        pass
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = hex_rgba(hexc) if not emit else (0.0, 0.0, 0.0, 1.0)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    p.inputs['Emission Color'].default_value = hex_rgba(hexc) if emit else (0, 0, 0, 1)
    p.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = hex_rgba(hexc)
    return m


def build_scene(name):
    """Fresh scene for one asset; never touches the owner's scenes."""
    old = bpy.data.scenes.get(name)
    if old is not None and old == bpy.context.window.scene:
        raise RuntimeError('scene %s is on screen: run close_build_scenes() in a separate call first' % name)
    if old is not None:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.scenes.remove(old)
    old_coll = bpy.data.collections.get(name)
    if old_coll is not None:
        bpy.data.collections.remove(old_coll)
    scn = bpy.data.scenes.new(name)
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    # objects go in a named child collection; export_glb exports that collection only
    scn.collection.children.link(bpy.data.collections.new(name))
    # Show it in the window. bpy.context only follows after this MCP call returns, so operators
    # (export/import) must run in a LATER call: see finish(). Running bpy.ops with a temp_override
    # scene that is not shown in the window crashed Blender 5.1.2 (depsgraph access violation).
    bpy.context.window.scene = scn
    return scn


def coll(scn):
    return scn.collection.children[scn.name]


def mat4(loc=(0, 0, 0), rot=(0, 0, 0), size=(1, 1, 1)):
    return (Matrix.Translation(Vector(loc)) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
            @ Matrix.Diagonal(Vector((size[0], size[1], size[2], 1.0))))


class Part:
    """Accumulates kitbash pieces into one bmesh with material slots."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def _mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _finish(self, before_faces, mat, bevel, segs):
        new_faces = [f for f in self.bm.faces if f not in before_faces]
        if bevel > 0:
            edges = {e for f in new_faces for e in f.edges}
            bmesh.ops.bevel(self.bm, geom=list(edges), offset=bevel, offset_type='OFFSET', segments=segs,
                            profile=0.5, affect='EDGES', clamp_overlap=True)
            new_faces = [f for f in self.bm.faces if f not in before_faces]
        mi = self._mi(mat)
        for f in new_faces:
            f.material_index = mi
        return new_faces

    def box(self, size, loc=(0, 0, 0), rot=(0, 0, 0), mat='boss_metal', bevel=0.0, segs=1):
        before = set(self.bm.faces)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat4(loc, rot, size))
        return self._finish(before, mat, bevel, segs)

    def cyl(self, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat='boss_metal', n=16, r2=None, bevel=0.0,
            sx=1.0, sy=1.0):
        """Cylinder/frustum along local Z. rot (90,0,0) lays it along Y, (0,90,0) along X."""
        before = set(self.bm.faces)
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=n, radius1=r,
                              radius2=r if r2 is None else r2, depth=depth,
                              matrix=mat4(loc, rot, (sx, sy, 1.0)))
        return self._finish(before, mat, bevel, 1)

    def frustum(self, bottom, top, height, loc=(0, 0, 0), rot=(0, 0, 0), mat='boss_metal', bevel=0.0,
                top_offset=(0, 0)):
        """Tapered box: bottom=(w,d), top=(w,d), centred on loc; top_offset shifts the top face (x,y)."""
        before = set(self.bm.faces)
        bw, bd = bottom
        tw, td = top
        ox, oy = top_offset
        h = height / 2
        pts = [(-bw / 2, -bd / 2, -h), (bw / 2, -bd / 2, -h), (bw / 2, bd / 2, -h), (-bw / 2, bd / 2, -h),
               (-tw / 2 + ox, -td / 2 + oy, h), (tw / 2 + ox, -td / 2 + oy, h), (tw / 2 + ox, td / 2 + oy, h),
               (-tw / 2 + ox, td / 2 + oy, h)]
        vs = [self.bm.verts.new(p) for p in pts]
        for idx in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.bm.faces.new([vs[i] for i in idx])
        bmesh.ops.transform(self.bm, matrix=mat4(loc, rot), verts=vs)
        return self._finish(before, mat, bevel, 1)

    def rivets(self, points, rot=(0, 0, 0), r=0.07, h=0.06, mat='boss_trim'):
        for p in points:
            self.cyl(r, h, p, rot, mat, n=6)

    def arc(self, r_in, r_out, z0, z1, a0, a1, steps, mat, bevel=0.0):
        """Solid ring sector around world Z; angles in degrees, 0 = Blender -Y (DCL +Z)."""
        before = set(self.bm.faces)
        rings = []
        for i in range(steps + 1):
            a = math.radians(a0 + (a1 - a0) * i / steps)
            dx, dy = math.sin(a), -math.cos(a)
            rings.append([self.bm.verts.new((r * dx, r * dy, z)) for r, z in
                          ((r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1))])
        for i in range(steps):
            a, b = rings[i], rings[i + 1]
            for k in range(4):
                self.bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
        self.bm.faces.new(list(reversed(rings[0])))
        self.bm.faces.new(rings[-1])
        return self._finish(before, mat, bevel, 1)

    def mirror_x(self):
        """Mirror the whole part across X (right-side copy of a left-side build)."""
        bmesh.ops.scale(self.bm, vec=(-1, 1, 1), verts=list(self.bm.verts))
        bmesh.ops.reverse_faces(self.bm, faces=list(self.bm.faces))

    def to_object(self, collection, name=None):
        bmesh.ops.recalc_face_normals(self.bm, faces=list(self.bm.faces))
        stale = bpy.data.meshes.get(name or self.name)
        if stale is not None and stale.users == 0:
            bpy.data.meshes.remove(stale)
        me = bpy.data.meshes.new(name or self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(material(m))
        ob = bpy.data.objects.new(name or self.name, me)
        collection.objects.link(ob)
        return ob


def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def export_glb(scn, filename):
    """Export only this asset's collection (never the owner's selection or scene)."""
    if bpy.context.scene != scn:
        raise RuntimeError('context scene is %s, expected %s: call finish() in a separate MCP call'
                           % (bpy.context.scene.name, scn.name))
    path = MODELS + '\\' + filename
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', collection=scn.name, use_selection=False,
                              export_yup=True, export_apply=True, export_draco_mesh_compression_enable=False,
                              export_cameras=False, export_lights=False, export_materials='EXPORT')
    return path


def finish(scene_name, filename):
    """Step 2 of every asset script, run in its own MCP call after the script built the scene."""
    scn = bpy.data.scenes[scene_name]
    export_glb(scn, filename)
    return {o.name: tris(o) for o in coll(scn).objects}


def open_verify_scene():
    """Step 1 of verification (own MCP call): a fresh empty scene shown in the window."""
    return build_scene('awk_verify').name


def verify_glb(filename):
    """Step 2 of verification (later MCP call, awk_verify is the context scene): re-import the GLB, report
    triangles, material base names, bounds (Blender axes), objects; then delete everything the import made."""
    if bpy.context.scene.name != 'awk_verify':
        raise RuntimeError('run open_verify_scene() in a previous MCP call')
    path = MODELS + '\\' + filename
    before = {k: set(getattr(bpy.data, k)) for k in ('objects', 'scenes', 'collections', 'meshes', 'materials',
                                                       'images')}
    bpy.ops.import_scene.gltf(filepath=path, import_select_created_objects=False)
    new_objs = [o for o in bpy.data.objects if o not in before['objects']]
    t = 0
    mats = set()
    lo = Vector((1e9, 1e9, 1e9))
    hi = -lo
    names = []
    for o in new_objs:
        if o.type != 'MESH':
            names.append(o.name + ':' + o.type)
            continue
        names.append(o.name)
        me = o.data
        me.calc_loop_triangles()
        t += len(me.loop_triangles)
        mats |= {m.name.split('.')[0] for m in me.materials if m}
        for v in me.vertices:
            w = o.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    out = {'file': filename, 'tris': t, 'materials': sorted(mats), 'objects': sorted(names),
           'bounds_min': [round(c, 3) for c in lo], 'bounds_max': [round(c, 3) for c in hi]}
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for k in ('collections', 'meshes', 'materials', 'images'):
        for d in [d for d in getattr(bpy.data, k) if d not in before[k]]:
            getattr(bpy.data, k).remove(d)
    out['new_scenes_from_import'] = [s.name for s in bpy.data.scenes if s not in before['scenes']]
    return out


def close_build_scenes():
    """Last step (own MCP call): show the owner's scene again and drop every awk_* scene and its data."""
    owner = bpy.data.scenes['Scene']
    bpy.context.window.scene = owner
    return owner.name


def purge_build_scenes():
    """Run after close_build_scenes() returned (window no longer shows an awk_* scene)."""
    gone = []
    for s in [s for s in bpy.data.scenes if s.name.startswith('awk_')]:
        for o in list(s.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        c = bpy.data.collections.get(s.name)
        if c is not None:
            bpy.data.collections.remove(c)
        gone.append(s.name)
        bpy.data.scenes.remove(s)
    for m in [m for m in bpy.data.meshes if m.users == 0]:
        bpy.data.meshes.remove(m)
    for m in [m for m in bpy.data.materials if m.users == 0 and m.name in MATERIALS]:
        bpy.data.materials.remove(m)
    return gone


def run(script_name):
    """Entry used from BlenderMCP: exec one asset script from assets/source."""
    g = {'__name__': '__awk__'}
    exec(open(REPO + r'\assets\source' + '\\' + script_name).read(), g)
    return g.get('result')
