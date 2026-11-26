"""Awakenz kneeling titan: Blender builders for the 11 boss parts (run inside Blender 5.1 via BlenderMCP).

Geometry is authored in DCL boss-local coordinates in the KNEELING pose (titan_rig.J), shifted so each part's
joint is the origin, then converted to Blender axes (DCL (x, y, z) -> Blender (-x, -z, y)) when the mesh is made.
Walk surfaces come from titan_rig.walk_surfaces(); each part with walk surfaces gets an invisible
`<part>_collider` mesh made of the same boxes (Decentraland treats `_collider` meshes as colliders).

Rebuild (each line its own BlenderMCP call; see docs/assets.md "Rebuild"):
  import os, sys; os.environ['AWK_REPO'] = r'<repo>'; sys.path.insert(0, r'<repo>\\assets\\source')
  import titan_parts as T; T.build('torso')          # scene awk_titan_torso, shown in the window
  T.A.finish('awk_titan_torso', 'boss_torso.glb')     # next call: export
  ... T.view('kneel') / T.view('seated'), then T.A.close_build_scenes() and T.A.purge_build_scenes()
"""
import importlib
import math

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

import awk_common as A
import titan_rig as R

importlib.reload(A)
importlib.reload(R)

CONV = Matrix(((-1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # DCL -> Blender
UP = Vector((0, 1, 0))


def basis(x, y, z):
    x, y, z = Vector(x), Vector(y), Vector(z)
    return Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1)))


def bone_basis(a, b, hint=(0, 0, 1)):
    """Y along a->b, Z toward hint (made perpendicular), X = Y x Z."""
    y = (Vector(b) - Vector(a)).normalized()
    h = Vector(hint)
    z = h - y * y.dot(h)
    if z.length < 1e-4:
        z = Vector((1, 0, 0)) - y * y.x
    z.normalize()
    return basis(y.cross(z), y, z)


class TP(A.Part):
    """Part built in world-kneel DCL coordinates, stored relative to the part's joint."""

    def __init__(self, name, part):
        super().__init__(name)
        self.o = Vector(R.J[R.PARTS[part][0]])

    def M(self, c, B=None):
        return Matrix.Translation(Vector(c) - self.o) @ (B if B is not None else Matrix.Identity(4))

    def boxw(self, size, c, mat='boss_metal', bevel=0.0, B=None):
        before = set(self.bm.faces)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=self.M(c, B) @ Matrix.Diagonal((*size, 1)))
        return self._finish(before, mat, bevel, 1)

    def minmax(self, mn, mx, mat='boss_trim', bevel=0.0):
        c = [(a + b) / 2 for a, b in zip(mn, mx)]
        return self.boxw([b - a for a, b in zip(mn, mx)], c, mat, bevel)

    def seg(self, a, b, r, mat='boss_metal', n=12, r2=None, bevel=0.0, spin=0.0):
        a, b = Vector(a), Vector(b)
        q = Vector((0, 0, 1)).rotation_difference(b - a)
        M = self.M((a + b) / 2) @ q.to_matrix().to_4x4() @ Matrix.Rotation(math.radians(spin), 4, 'Z')
        before = set(self.bm.faces)
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=n, radius1=r,
                              radius2=r if r2 is None else r2, depth=(b - a).length, matrix=M)
        return self._finish(before, mat, bevel, 1)

    def ball(self, c, r, mat='boss_metal_dark', u=10, v=6):
        before = set(self.bm.faces)
        bmesh.ops.create_uvsphere(self.bm, u_segments=u, v_segments=v, radius=r, matrix=self.M(c))
        return self._finish(before, mat, 0, 1)

    def studs(self, pts, r=0.08, h=0.05, mat='boss_trim'):
        """Rivet heads standing up (+Y) at world points."""
        for p in pts:
            p = Vector(p)
            self.seg(p, p + Vector((0, h, 0)), r, mat, n=6)

    def plate_along(self, a, b, w, t, off, hint, mat='boss_trim', bevel=0.05, frac=(0.1, 0.9)):
        """Armour plate on a bone: from frac[0] to frac[1] of a->b, width w, thickness t, offset off toward hint."""
        B = bone_basis(a, b, hint)
        a, b = Vector(a), Vector(b)
        p0, p1 = a.lerp(b, frac[0]), a.lerp(b, frac[1])
        c = (p0 + p1) / 2 + Vector(B.col[2][:3]) * off
        return self.boxw((w, (p1 - p0).length, t), c, mat, bevel, B)

    def to_object(self, collection, name=None):
        bmesh.ops.transform(self.bm, matrix=CONV, verts=list(self.bm.verts))
        return super().to_object(collection, name)


def surfaces(part):
    return [s for s in R.walk_surfaces() if s['part'] == part]


def surf_basis(s):
    return basis(s['ux'], UP, s['uz'])


def add_colliders(scn, part):
    """Invisible collider mesh: the same boxes (and octagon) as the visible walk surfaces."""
    S = surfaces(part)
    if not S:
        return None
    C = TP('%s_collider' % part, part)
    for s in S:
        c = s['c']
        if 'octagon' in s:
            C.seg((c[0], c[1] - s['size'][1] / 2, c[2]), (c[0], c[1] + s['size'][1] / 2, c[2]), s['octagon'],
                  'collider', n=8, spin=22.5)
        else:
            C.boxw(s['size'], c, 'collider', 0.0, surf_basis(s))
    return C.to_object(A.coll(scn))


# ---------------------------------------------------------------- parts

def build_pelvis(scn):
    P = TP('boss_pelvis', 'pelvis')
    P.boxw((5.6, 2.6, 3.6), (0, 7.3, -2.4), 'boss_metal', 0.18)
    P.boxw((4.8, 1.1, 0.35), (0, 7.9, -0.55), 'boss_trim', 0.05)            # belt plate
    P.boxw((2.0, 2.2, 0.5), (0, 6.6, -0.45), 'boss_metal_dark', 0.08)       # codpiece armour
    P.boxw((4.2, 0.12, 0.08), (0, 7.25, -0.36), 'seam_emissive')
    for x in (-2.0, -1.2, 1.2, 2.0):
        P.seg((x, 7.9, -0.38), (x, 7.9, -0.3), 0.08, 'boss_trim_worn', n=6)
    for s in (1, -1):
        P.ball((2.6 * s, 7.2, -2.4), 1.35)
        P.boxw((0.45, 2.2, 3.0), (3.05 * s, 7.6, -2.4), 'boss_trim', 0.06)   # hip guards
        P.boxw((0.1, 1.6, 2.4), (3.3 * s, 7.6, -2.4), 'boss_trim_worn')
        P.boxw((1.6, 1.2, 0.3), (1.6 * s, 7.4, -4.3), 'vent_grille', 0.04)  # rear exhaust
    for i in range(4):
        P.boxw((3.6, 0.08, 0.12), (0, 6.9 + i * 0.25, -4.45), 'boss_metal_dark')
    return [P.to_object(A.coll(scn))]


def build_torso(scn):
    P = TP('boss_torso', 'torso')
    w, sh = Vector(R.J['waist']), Vector(R.J['shoulder_r'])
    ax = Vector((0, sh.y - w.y, sh.z - w.z)).normalized()
    fwd = Vector((0, -ax.z, ax.y))
    B = basis((1, 0, 0), ax, fwd)

    def at(d, f=0.0, x=0.0):
        return w + ax * d + fwd * f + Vector((x, 0, 0))

    for i, d in enumerate((0.5, 1.3, 2.1)):                                      # abdomen segments
        P.boxw((4.4 - 0.2 * (i % 2), 0.75, 3.6), at(d), 'boss_metal_dark' if i % 2 else 'boss_metal', 0.1, B)
    P.boxw((8.4, 4.4, 4.6), at(4.6), 'boss_metal', 0.3, B)                      # chest block
    P.boxw((9.0, 1.2, 4.0), at(6.6, -0.2), 'boss_metal', 0.2, B)                # shoulder yoke
    for s in (1, -1):
        P.boxw((3.4, 2.8, 0.4), at(4.4, 2.35, 2.1 * s), 'boss_trim', 0.08, B)   # pectoral plates
        P.boxw((3.0, 0.12, 0.1), at(3.0, 2.58, 2.1 * s), 'boss_trim_worn', 0, B)
        P.boxw((0.1, 2.6, 0.08), at(4.4, 2.6, 0.55 * s), 'seam_emissive', 0, B)  # chest seams
        P.boxw((0.5, 3.6, 3.8), at(4.6, 0, 4.35 * s), 'boss_trim', 0.08, B)      # side armour
        for k in range(3):
            P.boxw((0.16, 0.2, 3.4), at(3.4 + k * 1.1, 0, 4.65 * s), 'boss_metal_dark', 0, B)
        for dx in (-1.4, 1.4):
            for dy in (-1.1, 0, 1.1):
                p = at(4.4 + dy, 2.56, (2.1 + dx) * s)
                P.seg(p, p + fwd * 0.08, 0.09, 'boss_trim_worn', n=6)
        P.seg((4.4 * s, 14.0, 1.4), (6.2 * s, 14.0, 1.4), 1.3, 'boss_metal_dark', n=12)  # shoulder sockets
        P.seg((5.9 * s, 14.0, 1.4), (6.3 * s, 14.0, 1.4), 1.5, 'boss_trim', n=12)
    # back carapace under the deck, spine ridge, hydraulic lines
    P.boxw((9.6, 3.6, 5.8), (0, 15.0, -2.9), 'boss_metal', 0.25)
    P.boxw((7.6, 3.0, 2.6), (0, 12.4, -3.2), 'boss_metal_dark', 0.2)
    for k in range(4):
        P.boxw((0.7, 0.9, 0.8), (0, 15.6 - k * 1.3, -5.9), 'boss_trim', 0.06)
    for x in (-3.2, 3.2):
        P.seg((x, 12.0, -4.4), (x * 0.9, 16.2, -5.9), 0.18, 'boss_metal_dark', n=6)
    # walk surfaces: shoulder pad, its steps, back deck (+ the left pad, decorative)
    for s in surfaces('torso'):
        P.boxw(s['size'], s['c'], 'boss_trim', 0.04)
    lp = R.PAD
    P.minmax((-lp['max'][0], lp['min'][1], lp['min'][2]), (-lp['min'][0], lp['max'][1], lp['max'][2]), 'boss_trim', 0.04)
    for x0, x1 in ((-7.6, -3.6), (3.6, 7.6)):
        P.minmax((x0, 14.7, -0.6), (x1, 15.15, 3.4), 'boss_metal', 0.1)        # pad shell
        P.minmax((x0, 15.0, 3.4), (x1, 15.12, 3.48), 'warning_emissive')        # warning lip
        P.studs([(x, 15.6, z) for x in (x0 + 0.45, x1 - 0.45) for z in (-0.15, 2.95)], h=0.04)
    d = R.DECK
    for z in (-1.6, -2.9, -4.2):  # panel lines, flush with the deck top
        P.minmax((d['min'][0] + 0.3, d['max'][1] - 0.02, z - 0.04), (d['max'][0] - 0.3, d['max'][1] + 0.005, z + 0.04),
                 'boss_metal_dark')
    P.minmax((d['min'][0], d['max'][1] - 0.25, d['max'][2] - 0.02), (d['max'][0], d['max'][1] - 0.12, d['max'][2] + 0.04),
             'seam_emissive')
    for x in (-R.VENT_X, R.VENT_X):  # stand-spot marks
        for dz in (-0.75, 0.75):
            P.minmax((x - 0.75, R.DECK_TOP - 0.02, R.VENT_STAND_Z + dz - 0.05),
                     (x + 0.75, R.DECK_TOP + 0.005, R.VENT_STAND_Z + dz + 0.05), 'warning_emissive')
    P.boxw((5.2, 0.9, 0.9), (0, 17.2, 0.25), 'boss_metal', 0.1)                  # collar guard
    body = P.to_object(A.coll(scn))
    # chest core housing + core (own mesh/material for recolour)
    c = Vector(R.chest_core_world_kneel())
    H = TP('core_chest_housing', 'torso')
    H.seg(c - fwd * 0.4, c + fwd * 0.15, 1.15, 'boss_metal_dark', n=16)
    H.seg(c + fwd * 0.05, c + fwd * 0.25, 1.0, 'boss_trim', n=16)
    for k in range(8):
        a = math.radians(k * 45 + 22.5)
        p = c + fwd * 0.25 + Vector((1.07 * math.cos(a), 0, 0)) + ax * (1.07 * math.sin(a))
        H.seg(p, p + fwd * 0.08, 0.08, 'boss_trim_worn', n=6)
    housing = H.to_object(A.coll(scn))
    K = TP('core_chest', 'torso')
    K.seg(c, c + fwd * 0.45, R.CHEST_CORE_R, 'core_emissive', n=16)
    K.seg(c + fwd * 0.45, c + fwd * 0.75, R.CHEST_CORE_R, 'core_emissive', n=16, r2=0.35)
    core = K.to_object(A.coll(scn))
    # back vents: separate meshes so the scene can swap them when broken; grilles face the deck (+Z)
    vents = []
    for name, x in (('vent_l', R.VENT_X), ('vent_r', -R.VENT_X)):
        V = TP(name, 'torso')
        V.boxw((2.2, 2.8, 1.1), (x, 17.9, -6.05), 'boss_metal', 0.1)
        V.boxw((1.7, 2.0, 0.08), (x, 18.0, -5.48), 'vent_grille')
        for k in range(5):
            V.boxw((1.75, 0.1, 0.16), (x, 17.2 + k * 0.4, -5.42), 'boss_metal_dark')
        V.boxw((2.3, 0.14, 0.14), (x, 19.35, -5.5), 'warning_emissive')
        V.seg((x, 19.3, -6.2), (x, 20.4, -6.2), 0.35, 'boss_metal_dark', n=8)
        vents.append(V.to_object(A.coll(scn)))
    return [body, housing, core] + vents


def build_head(scn):
    P = TP('boss_head', 'head')
    P.seg((0, 16.4, 1.6), (0, 17.6, 1.8), 1.1, 'boss_metal_dark', n=10)         # neck
    P.boxw((4.2, 4.4, 4.0), (0, 19.9, 2.4), 'boss_metal', 0.35)                 # helm
    P.boxw((3.4, 1.4, 2.8), (0, 17.8, 3.3), 'boss_metal_dark', 0.15)            # jaw
    P.boxw((4.5, 0.55, 0.7), (0, 20.7, 4.35), 'boss_trim', 0.08)                # brow
    P.boxw((3.2, 0.32, 0.12), (0, 20.05, 4.45), 'eye_emissive')                 # visor slit
    for s in (1, -1):
        P.boxw((0.4, 3.0, 3.2), (2.2 * s, 19.6, 2.6), 'boss_trim', 0.06)        # cheek plates
        P.boxw((0.08, 2.4, 0.1), (2.42 * s, 19.6, 4.0), 'boss_trim_worn')
        P.boxw((0.6, 0.9, 3.8), (1.05 * s, 22.4, 1.9), 'boss_trim', 0.06)       # crest fins around the core
        P.seg((2.0 * s, 21.4, 0.8), (2.7 * s, 23.1, -0.7), 0.3, 'boss_metal_dark', n=6, r2=0.12)  # horns
        for dy in (-1, 0, 1):
            P.seg((2.38 * s, 19.6 + dy, 1.5), (2.46 * s, 19.6 + dy, 1.5), 0.08, 'boss_trim_worn', n=6)
    for k in range(4):
        P.boxw((2.6, 0.1, 0.08), (0, 17.4 + k * 0.3, 4.72), 'vent_grille')      # mouth grille
    P.seg((0, 21.9, 1.8), (0, 22.2, 1.8), 0.8, 'boss_metal_dark', n=12)         # core socket
    body = P.to_object(A.coll(scn))
    K = TP('core_head', 'head')
    K.ball(R.to_world(R.kneel_pose(), 'head', R.HEAD_CORE_LOCAL), R.HEAD_CORE_R, 'core_head_emissive', u=12, v=8)
    return [body, K.to_object(A.coll(scn))]


def arm_upper(scn, side):
    part = 'upperarm_' + side
    S, E = Vector(R.J['shoulder_' + side]), Vector(R.J['elbow_' + side])
    s = -1 if side == 'r' else 1
    P = TP('boss_' + part, part)
    P.ball(S, 1.35)
    P.seg(S, E, 1.15, 'boss_metal', n=12)
    P.plate_along(S, E, 1.9, 0.3, 1.15, (s, 0.4, 0), 'boss_trim', frac=(0.2, 0.8))      # outer plate
    P.plate_along(S, E, 0.1, 0.06, 1.32, (s, 0.4, 0), 'boss_trim_worn', frac=(0.22, 0.78))
    for f in (0.3, 0.55, 0.8):
        P.seg(S.lerp(E, f - 0.04), S.lerp(E, f + 0.04), 1.25, 'boss_metal_dark', n=12)  # bands
    side_v = Vector((1, 0, 0))
    for dx in (-0.9, 0.9):
        P.seg(S.lerp(E, 0.1) + side_v * dx + Vector((0, -0.7, 0)), S.lerp(E, 0.9) + side_v * dx * 0.7 + Vector((0, -0.7, 0)),
              0.14, 'boss_metal_dark', n=6)                                                # pistons
    for sf in surfaces(part):
        P.boxw(sf['size'], sf['c'], 'boss_trim', 0.04)
        P.boxw((sf['size'][0] - 0.2, 0.06, 0.06), (sf['c'][0], sf['c'][1] + 0.1, sf['c'][2] + sf['size'][2] / 2),
               'seam_emissive')
    return [P.to_object(A.coll(scn))]


def build_upperarm_r(scn):
    return arm_upper(scn, 'r')


def build_upperarm_l(scn):
    return arm_upper(scn, 'l')


def build_forearm_r(scn):
    P = TP('boss_forearm_r', 'forearm_r')
    W, E = Vector(R.J['wrist_r']), Vector(R.J['elbow_r'])
    P.seg(W, E, 1.75, 'boss_metal', n=8, r2=1.4, spin=22.5)                      # gauntlet column
    for y in (3.2, 7.6, 12.2):
        P.seg((W.x, y, W.z), (W.x, y + 0.25, W.z), R.column_radius(y) + 0.08, 'boss_metal_dark', n=8, spin=22.5)
    P.seg((W.x, 0.9, W.z), (W.x, 2.3, W.z), 1.95, 'boss_metal_dark', n=8, spin=22.5)  # wrist ring
    P.ball(E, 1.3)
    cx, cz = R.COL
    P.seg((cx, R.CAP_TOP - 0.3, cz), (cx, R.CAP_TOP, cz), R.CAP_R, 'boss_trim', n=8, spin=22.5)  # elbow cap
    P.seg((cx, R.CAP_TOP - 0.12, cz), (cx, R.CAP_TOP - 0.05, cz), R.CAP_R + 0.03, 'seam_emissive', n=8, spin=22.5)
    for s in surfaces('forearm_r'):
        if s['name'] == 'hand':
            P.boxw(s['size'], s['c'], 'boss_metal', 0.12)
            for k in range(4):  # knuckle plates
                P.boxw((0.72, 0.16, 0.5), (-6.75 + k * 0.78, R.HAND_TOP - 0.05, 9.6), 'boss_trim', 0.04)
            P.boxw((1.0, 0.6, 2.6), (-3.5, 0.3, 7.6), 'boss_metal', 0.08)       # thumb
        elif s['name'] == 'fingers':
            for k in range(4):
                P.boxw((0.66, R.FINGER_TOP, 1.85), (-6.75 + k * 0.78, R.FINGER_TOP / 2, 10.85), 'boss_metal', 0.06)
                P.boxw((0.7, 0.1, 0.3), (-6.75 + k * 0.78, R.FINGER_TOP - 0.04, 11.0), 'boss_trim_worn')
        elif s['name'].startswith('plate'):
            B = surf_basis(s)
            cc = Vector(s['c'])
            ux, uz = Vector(s['ux']), Vector(s['uz'])
            topv = Vector((0, s['size'][1] / 2, 0))
            P.boxw(s['size'], cc, 'boss_trim', 0.05, B)
            P.boxw((s['size'][0] - 0.3, 0.07, 0.07), cc + uz * (-s['size'][2] / 2) + topv * 0.4, 'seam_emissive', 0, B)
            P.boxw((0.6, 0.8, 0.9), cc + ux * (-0.3) + Vector((0, -0.55, 0)), 'boss_metal_dark', 0.04, B)  # bracket
            P.studs([cc + topv + ux * 0.65 + uz * dz for dz in (-0.45, 0.45)], h=0.04)
    return [P.to_object(A.coll(scn))]


def build_forearm_l(scn):
    P = TP('boss_forearm_l', 'forearm_l')
    E, W = Vector(R.J['elbow_l']), Vector(R.J['wrist_l'])
    P.ball(E, 1.3)
    P.seg(E, W, 1.4, 'boss_metal', n=8, r2=1.75, spin=22.5)
    for f in (0.2, 0.5, 0.8):
        P.seg(E.lerp(W, f), E.lerp(W, f + 0.03), 1.55 + 0.3 * f, 'boss_metal_dark', n=8, spin=22.5)
    P.plate_along(E, W, 2.0, 0.35, 1.6, (1, 0, 0), 'boss_trim', frac=(0.1, 0.9))
    P.plate_along(E, W, 0.12, 0.06, 1.8, (1, 0, 0), 'seam_emissive', frac=(0.15, 0.85))
    fist = Vector((7.4, 1.0, 4.8))
    P.boxw((2.6, 2.0, 2.8), fist, 'boss_metal', 0.15)
    for k in range(4):
        P.boxw((0.6, 0.6, 0.5), fist + Vector((-0.95 + k * 0.63, -0.6, 1.4)), 'boss_trim', 0.05)
    return [P.to_object(A.coll(scn))]


def leg(part, a, b, r0, r1, side):
    s = -1 if side == 'r' else 1
    a, b = Vector(a), Vector(b)
    P = TP('boss_' + part, part)
    P.seg(a, b, r0, 'boss_metal', n=10, r2=r1)
    P.plate_along(a, b, 1.9, 0.35, r0 * 0.95, (0, 0.3, 1), 'boss_trim', frac=(0.12, 0.88))
    P.plate_along(a, b, 0.1, 0.06, r0 * 0.95 + 0.2, (0, 0.3, 1), 'boss_trim_worn', frac=(0.15, 0.85))
    P.plate_along(a, b, 1.2, 0.3, r0 * 0.9, (s, 0, 0), 'boss_metal_dark', frac=(0.2, 0.8))
    for dx in (-0.7, 0.7):
        P.seg(a.lerp(b, 0.15) + Vector((dx, 0, -0.8)), a.lerp(b, 0.85) + Vector((dx, 0, -0.8)),
              0.13, 'boss_metal_dark', n=6)
    return P


def build_thigh_r(scn):
    return [leg('thigh_r', R.J['hip_r'], R.J['knee_r'], 1.3, 1.1, 'r').to_object(A.coll(scn))]


def build_thigh_l(scn):
    return [leg('thigh_l', R.J['hip_l'], R.J['knee_l'], 1.3, 1.1, 'l').to_object(A.coll(scn))]


def build_shin_r(scn):
    K, An = R.J['knee_r'], R.J['ankle_r']
    P = leg('shin_r', K, An, 1.1, 0.85, 'r')
    P.ball(K, 1.3)
    P.boxw((2.0, 1.4, 1.2), (K[0], K[1] + 0.2, K[2] + 0.9), 'boss_trim', 0.1)   # knee guard
    P.boxw((2.0, 1.0, 2.6), (An[0], 0.5, An[2] - 1.2), 'boss_metal', 0.1)       # foot, toes behind
    P.boxw((1.8, 0.3, 0.6), (An[0], 0.7, An[2] - 2.6), 'boss_trim', 0.05)
    return [P.to_object(A.coll(scn))]


def build_shin_l(scn):
    K, An = R.J['knee_l'], R.J['ankle_l']
    P = leg('shin_l', K, An, 1.1, 0.85, 'l')
    P.ball(K, 1.3)
    P.boxw((2.0, 1.2, 1.4), (K[0], K[1] + 0.9, K[2] + 0.4), 'boss_trim', 0.1)   # knee guard
    P.boxw((2.2, 1.0, 3.2), (An[0], 0.5, An[2] + 1.3), 'boss_metal', 0.1)       # foot
    for k in range(3):
        P.boxw((0.6, 0.4, 0.7), (An[0] - 0.7 + k * 0.7, 0.4, An[2] + 3.0), 'boss_trim', 0.05)
    return [P.to_object(A.coll(scn))]


def build(part):
    """Build one part into its own scene awk_titan_<part> (shown in the window). Export in a LATER call."""
    scn = A.build_scene('awk_titan_' + part)
    objs = globals()['build_' + part](scn)
    col = add_colliders(scn, part)
    if col is not None:
        objs.append(col)
    return {o.name: A.tris(o) for o in objs}


# ---------------------------------------------------------------- assembled preview + checks

def _bl_matrix(pos, quat):
    x, y, z, w = quat
    Md = Quaternion((w, x, y, z)).to_matrix().to_4x4()
    Md.translation = Vector(pos)
    return CONV @ Md @ CONV.inverted()


def view(pose='kneel', sweep_deg=None):
    """Scene awk_titan_view: copies of every built part (meshes shared) placed in a pose. Needs the
    awk_titan_<part> scenes. Shown in the window; render/check in a later call."""
    scn = A.build_scene('awk_titan_view')
    P = R.seated_pose() if pose == 'seated' else R.kneel_pose()
    if sweep_deg is not None:
        P.update(R.sweep_pose(sweep_deg))
    for part in R.ORDER:
        src = bpy.data.scenes.get('awk_titan_' + part)
        if src is None:
            continue
        for o in A.coll(src).objects:
            c = bpy.data.objects.new(o.name + '_v', o.data)
            c.matrix_world = _bl_matrix(*P[part])
            A.coll(scn).objects.link(c)
    return len(A.coll(scn).objects)


def checks():
    """On awk_titan_view in the kneel pose: headroom above each route point (ray straight up to the first
    visible mesh), ground footprint below y 3 outside 11 m (planted hand exempt), visible triangle total."""
    from mathutils.bvhtree import BVHTree
    scn = bpy.context.scene
    vis = [o for o in A.coll(scn).objects if '_collider' not in o.name]
    trees = []
    for o in vis:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        trees.append(BVHTree.FromBMesh(bm))
        bm.free()
    head = []
    for p in R.route_points():
        org = CONV @ Vector((p[0], p[1] + 0.12, p[2]))
        best = 9.9
        for t in trees:
            hit = t.ray_cast(org, Vector((0, 0, 1)), 9.9)
            if hit[0] is not None:
                best = min(best, hit[3])
        head.append(round(best + 0.12, 2))
    far = []
    for o in vis:
        for v in o.data.vertices:
            wv = o.matrix_world @ v.co
            d = (-wv.x, wv.z, -wv.y)
            hand = 'forearm_r' in o.name and -7.6 <= d[0] <= -3.4 and d[2] >= 4
            if d[1] < 3 and math.hypot(d[0], d[2]) > 11 and not hand:
                far.append([round(c, 2) for c in d])
    return {'headroom_m': head, 'min_headroom': min(head), 'footprint_violations': far[:10], 'n_far': len(far),
            'tris': sum(A.tris(o) for o in vis)}
