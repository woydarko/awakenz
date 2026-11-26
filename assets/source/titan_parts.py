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

    def hull(self, pts, mat='boss_metal', bevel=0.0):
        """Convex hull of world points (coplanar triangles merged, so a bevel only hits real edges)."""
        before = set(self.bm.faces)
        vs = [self.bm.verts.new(Vector(p) - self.o) for p in pts]
        ret = bmesh.ops.convex_hull(self.bm, input=vs)
        junk = [g for g in ret['geom_interior'] + ret['geom_unused'] if isinstance(g, bmesh.types.BMVert)]
        if junk:
            bmesh.ops.delete(self.bm, geom=junk, context='VERTS')
        new = [f for f in self.bm.faces if f not in before]
        bmesh.ops.dissolve_limit(self.bm, angle_limit=0.02, verts=list({v for f in new for v in f.verts}),
                                 edges=list({e for f in new for e in f.edges}))
        return self._finish(before, mat, bevel, 1)

    def loft(self, stations, mat='boss_metal', bevel=0.0):
        """Closed tube through cross-sections. stations: [(centre, across, normal, [(a, b), ...])], profile
        points (a along across, b along normal), same count and order at every station."""
        before = set(self.bm.faces)
        rings = []
        for c, ac, n, prof in stations:
            c, ac, n = Vector(c), Vector(ac), Vector(n)
            rings.append([self.bm.verts.new(c + ac * a + n * b - self.o) for a, b in prof])
        k = len(rings[0])
        for r0, r1 in zip(rings, rings[1:]):
            for i in range(k):
                self.bm.faces.new((r0[i], r0[(i + 1) % k], r1[(i + 1) % k], r1[i]))
        self.bm.faces.new(rings[0])
        self.bm.faces.new(list(reversed(rings[-1])))
        return self._finish(before, mat, bevel, 1)

    def to_object(self, collection, name=None):
        bmesh.ops.transform(self.bm, matrix=CONV, verts=list(self.bm.verts))
        return super().to_object(collection, name)


def prof8(wt, wm, hu, hd, ch=0.35):
    """Chamfered octagon cross-section: flat top half-width wt at +hu, sides half-width wm, bottom at -hd."""
    return [(-wt, hu), (wt, hu), (wm, hu - ch), (wm, -hd + ch), (wt * 0.8, -hd), (-wt * 0.8, -hd),
            (-wm, -hd + ch), (-wm, hu - ch)]


def line_frame(p0, p1):
    """across (horizontal), normal (up-ish), along for a walk line p0 -> p1 (same as titan_rig.ramp_frame)."""
    al = (Vector(p1) - Vector(p0)).normalized()
    ac = Vector((0, 1, 0)).cross(al).normalized()
    n = al.cross(ac)
    if n.y < 0:
        ac, n = -ac, -n
    return ac, n, al


def ramp_plate(P, s, mat, bevel=0.05, shrink=0.0, w=None, t=None, lift=0.0):
    ac, n, al, c = (Vector(v) for v in R.ramp_frame(s))
    L = (Vector(s['ramp'][1]) - Vector(s['ramp'][0])).length - shrink
    t = s['t'] if t is None else t
    c = c + n * (s['t'] / 2 - t / 2 + lift)
    return P.boxw((s['w'] if w is None else w, t, L), c, mat, bevel, basis(ac, n, al))


def walk_plates(P, part):
    """Visible armour plates on every ramp surface of a part: plate, glowing low edge, side rails, grip bars."""
    for i, s in enumerate(x for x in surfaces(part) if 'ramp' in x and x['name'] != 'fingers'):
        ac, n, al, c = (Vector(v) for v in R.ramp_frame(s))
        p0, p1 = Vector(s['ramp'][0]), Vector(s['ramp'][1])
        L = (p1 - p0).length
        B = basis(ac, n, al)
        ramp_plate(P, s, 'boss_trim' if i % 2 else 'boss_trim_worn', 0.06, shrink=0.1)
        P.boxw((s['w'] - 0.4, 0.06, 0.1), p0 + al * 0.12 + n * 0.01, 'seam_emissive', 0, B)
        for side in (-1, 1):
            P.boxw((0.14, 0.12, L - 0.3), (p0 + p1) / 2 + ac * side * (s['w'] / 2 - 0.1) + n * 0.04,
                   'boss_metal_dark', 0.02, B)
        for f in (0.45, 0.75):
            P.boxw((s['w'] - 0.7, 0.05, 0.12), p0.lerp(p1, f) + n * 0.02, 'boss_metal_dark', 0, B)


def bone_loft(P, a, b, hint, secs, mat='boss_metal', bevel=0.08):
    """Chamfered-octagon tube along the bone a -> b; secs: [(fraction, wt, wm, hu, hd)], normal toward hint."""
    B = bone_basis(a, b, hint)
    x, z = Vector(B.col[0][:3]), Vector(B.col[2][:3])
    a, b = Vector(a), Vector(b)
    return P.loft([(a.lerp(b, f), x, z, prof8(wt, wm, hu, hd, min(0.35, 0.3 * wm))) for f, wt, wm, hu, hd in secs],
                  mat, bevel)


def hinge(P, c, axis, r, half, mat='boss_metal_dark'):
    """Cylinder joint: hub along axis with trim rings and bolt caps at both ends."""
    c, ax = Vector(c), Vector(axis).normalized()
    P.seg(c - ax * half, c + ax * half, r, mat, n=12, bevel=0.04)
    for sd in (-1, 1):
        P.seg(c + ax * sd * (half - 0.1), c + ax * sd * (half + 0.15), r * 1.12, 'boss_trim', n=12, bevel=0.03)
        P.seg(c + ax * sd * (half + 0.15), c + ax * sd * (half + 0.25), r * 0.4, 'boss_trim_worn', n=8)


def piston(P, a, b, r=0.26):
    """Hydraulic ram a -> b: barrel, rod, ball mounts."""
    a, b = Vector(a), Vector(b)
    P.seg(a, a.lerp(b, 0.55), r, 'boss_metal_dark', n=10, bevel=0.02)
    P.seg(a.lerp(b, 0.5), b, r * 0.5, 'boss_trim_worn', n=8)
    P.ball(a, r * 1.3, 'boss_trim', u=8, v=5)
    P.ball(b, r * 1.15, 'boss_trim', u=8, v=5)


def hose(P, a, b, sag, n=6, r=0.12):
    """Cable/hose a -> b sagging by the vector sag at the middle."""
    a, b, sag = Vector(a), Vector(b), Vector(sag)
    pts = [a.lerp(b, k / n) + sag * math.sin(math.pi * k / n) for k in range(n + 1)]
    for p, q in zip(pts, pts[1:]):
        P.seg(p, q, r, 'boss_metal_dark', n=6)


def surfaces(part):
    return [s for s in R.walk_surfaces() if s['part'] == part]


def surf_basis(s):
    return basis(s['ux'], UP, s['uz'])


def add_colliders(scn, part):
    """Invisible collider mesh: the same boxes (and octagon) as the visible walk surfaces."""
    S = surfaces(part)
    K = [b for b in R.blockers() if b['part'] == part]
    if not S and not K:
        return None
    C = TP('%s_collider' % part, part)
    for b in K:  # solid blockers: torso body, shoulder shelf, elbow railing
        C.boxw(b['size'], b['c'], 'collider', 0.0, basis(*b['axes']))
    for s in S:
        c = s.get('c')
        if 'ramp' in s:
            ramp_plate(C, s, 'collider', 0.0)
        elif 'octagon' in s:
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
    for s in (1, -1):
        hinge(P, (2.3 * s, 7.2, -2.4), (1, 0, 0), 1.05, 0.75)                     # hip axle
        piston(P, (2.4 * s, 8.4, -3.9), (2.0 * s, 9.6, -3.6), 0.22)                # hip-to-spine ram
        P.boxw((1.2, 0.9, 0.7), (1.9 * s, 6.3, -0.5), 'boss_trim', 0.08)          # belt pouches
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
    P.boxw((9.6, 3.6, 5.4), (0, 15.0, -3.1), 'boss_metal', 0.25)                 # stops behind the pad steps
    P.boxw((7.6, 3.0, 2.6), (0, 12.4, -3.2), 'boss_metal_dark', 0.2)
    for k in range(4):
        P.boxw((0.7, 0.9, 0.8), (0, 15.6 - k * 1.3, -5.9), 'boss_trim', 0.06)
    for x in (-3.2, 3.2):
        P.seg((x, 12.0, -4.4), (x * 0.9, 16.2, -5.9), 0.18, 'boss_metal_dark', n=6)
    # walk surfaces: shoulder pad, its steps, back deck (+ the left pad, decorative)
    for s in surfaces('torso'):
        if 'ramp' not in s:
            P.boxw(s['size'], s['c'], 'boss_trim', 0.04)
            continue
        # pad -> deck ramp: wedge on the pad along the deck front edge, plate on top, chevrons, glowing edge
        (x0, y0, zc), (x1, y1, _) = s['ramp']
        z0, z1 = R.PAD_RAMP['z']
        P.hull([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0 - 0.02), (x1, y1 - 0.3), (x1, y0 - 0.02))],
               'boss_metal', 0.05)
        ramp_plate(P, s, 'boss_trim', 0.05, shrink=0.05)
        ac, n, al, c = (Vector(v) for v in R.ramp_frame(s))
        p0, p1 = Vector(s['ramp'][0]), Vector(s['ramp'][1])
        for f in (0.25, 0.5, 0.75):
            q = p0.lerp(p1, f) + n * 0.01
            for sd in (-1, 1):
                P.boxw((0.1, 0.03, 0.75), q + ac * sd * 0.3 - al * 0.15, 'seam_emissive', 0,
                       basis(ac, n, al) @ Matrix.Rotation(math.radians(35 * sd), 4, 'Y'))
        P.boxw((s['w'] - 0.2, 0.06, 0.1), p0 + al * 0.1 + n * 0.01, 'warning_emissive', 0, basis(ac, n, al))
    for mn, mx in R.deck_rails():  # deck railing, visible between the vents (vent boxes cover the back rail there)
        xs = [(mn[0], mx[0])]
        if mx[2] - R.DECK['min'][2] < 1e-6:
            xs = [(mn[0], -R.VENT_X - 1.1), (-R.VENT_X + 1.1, R.VENT_X - 1.1), (R.VENT_X + 1.1, mx[0])]
        for a, b in xs:
            P.minmax((a, mn[1], mn[2]), (b, mx[1], mx[2]), 'boss_trim', 0.04)
            P.minmax((a + 0.03, mx[1] - 0.02, mn[2] - 0.02), (b - 0.03, mx[1] + 0.06, mx[2] + 0.02), 'warning_emissive')
    for sd in (-1, 1):  # shoulder-blade shelves between the upper arms and the body (right one is a collider)
        P.minmax((min(4.6 * sd, 5.6 * sd), 13.2, -5.5), (max(4.6 * sd, 5.6 * sd), R.PAD_TOP, -0.4), 'boss_metal', 0.12)
        for k in range(3):
            P.minmax((min(4.6 * sd, 5.62 * sd), 13.6 + k * 0.6, -5.3), (max(4.6 * sd, 5.62 * sd), 13.75 + k * 0.6, -0.6),
                     'boss_metal_dark')
    lp = R.PAD
    P.minmax((-lp['max'][0], lp['min'][1], lp['min'][2]), (-lp['min'][0], lp['max'][1], lp['max'][2]), 'boss_trim', 0.04)
    for sd in (-1, 1):  # pauldrons: thick shell, outer and front skirts in two layers, down over the shoulder hub
        xo, xi = 7.6 * sd, 3.0 * sd
        x0, x1 = min(xo, xi), max(xo, xi)
        P.minmax((x0, 14.5, -0.6), (x1, 15.15, 3.4), 'boss_metal', 0.12)        # pad shell
        P.minmax((x0, 15.0, 3.4), (x1, 15.12, 3.48), 'warning_emissive')        # warning lip
        for k, (y0, y1) in enumerate(((13.7, 15.15), (12.6, 13.95))):
            o = 0.12 * k
            P.hull([(xo + sd * (0.05 + o + dx), y, z) for dx, y in ((0.0, y1), (0.3, y0), (-0.3, y1), (0.0, y0))
                    for z in (-0.5 + 0.3 * k, 3.3 - 0.3 * k)], 'boss_metal' if k else 'boss_trim', 0.06)
            P.hull([(x, y, 3.45 + o + dz) for x in (xo - sd * 0.4, xo - sd * (2.9 - 0.4 * k))
                    for dz, y in ((0.0, y1), (0.3, y0), (-0.3, y1), (0.0, y0))], 'boss_trim' if k else 'boss_metal', 0.06)
        P.minmax((x0 + 0.3, 14.0, -0.3), (x1 - 0.3, 14.6, 3.1), 'boss_metal_dark', 0.08)  # neck of the pad
        P.studs([(xo - sd * 0.45, 15.6, z) for z in (-0.15, 2.95)], h=0.04)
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
    for s in (1, -1):
        piston(P, at(0.6, 0.4, 2.2 * s), at(3.0, 0.9, 3.8 * s), 0.24)              # waist-to-chest rams
        piston(P, at(0.4, -1.4, 2.0 * s), at(2.9, -1.6, 3.6 * s), 0.24)
        hose(P, (3.6 * s, 13.2, -5.7), (5.6 * s, 13.4, -0.4), (0.5 * s, -0.8, 0))   # back to shoulder hoses
        hose(P, (2.6 * s, 12.6, -5.6), (5.0 * s, 12.6, 0.2), (0.4 * s, -1.0, 0))
        P.seg((1.6 * s, 17.65, 0.25), (1.6 * s, 18.15, 0.25), 0.3, 'boss_metal_dark', n=8)  # collar exhausts
        P.seg((1.6 * s, 18.05, 0.25), (1.6 * s, 18.12, 0.25), 0.33, 'warning_emissive', n=8)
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
    for s in (1, -1):
        hinge(P, (2.35 * s, 18.2, 2.2), (1, 0, 0), 0.55, 0.2)                      # jaw hinge
        piston(P, (1.3 * s, 16.7, 1.0), (1.5 * s, 17.6, 2.6), 0.16)                # jaw rams
        hose(P, (0.7 * s, 16.5, 0.6), (1.6 * s, 18.4, 0.6), (0.3 * s, 0, -0.3), n=4, r=0.1)
        P.boxw((0.5, 0.7, 3.4), (1.05 * s, 22.0, 2.0), 'boss_metal_dark', 0.05)    # layered crest base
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
    bone_loft(P, S, E, (s, 0.4, 0), [(-0.05, 0.8, 1.1, 1.05, 1.05), (0.45, 0.85, 1.25, 1.15, 1.2),
                                     (1.05, 0.75, 1.05, 1.0, 1.0)])
    hose(P, S + Vector((0, 0.2, -1.2)), E + Vector((0, 0.4, -1.1)), (0, -0.4, -0.3))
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


def build_upperarm_l(scn):
    return arm_upper(scn, 'l')


def _shell_st(at, ac, n, s, wt, wm, hu, hd, dy=0.0, ch=0.35):
    """Cross-section station under the walk line: profile top flush with the plate bottoms (+dy)."""
    return (Vector(at(s)) - n * (R.PLATE_T + hu - dy), ac, n, prof8(wt, wm, hu, hd, ch))


def _hose(P, pts, r=0.13, mat='boss_metal_dark'):
    for a, b in zip(pts, pts[1:]):
        P.seg(a, b, r, mat, n=6)


def build_upperarm_r(scn):
    """Right upper arm: second ramp from the elbow cap up to the back edge of the shoulder pad."""
    P = TP('boss_upperarm_r', 'upperarm_r')
    at, L = R.upper_at, R.UPPER_LEN
    ac, n, al = line_frame(at(0), at(1))
    st = lambda s, *d, **k: _shell_st(at, ac, n, s, *d, **k)  # noqa: E731
    nar = [x for x in surfaces('upperarm_r') if x['name'] in R.NARROW]                 # narrow ridge section
    plan = lambda p: math.hypot(p[0] - R.C_PT[0], p[2] - R.C_PT[2])  # noqa: E731
    n0 = plan(nar[0]['ramp'][0]) if nar else L
    n1 = plan(nar[-1]['ramp'][1]) if nar else L
    wn = (R.NARROW[nar[0]['name']] / 2 - 0.02) if nar else 1.05
    P.loft([st(-1.0, 1.0, 1.35, 0.85, 1.5), st(1.6, 1.05, 1.6, 0.9, 1.95), st(n0 - 0.25, 1.05, 1.55, 0.9, 1.85),
            st(n0 + 0.05, wn, 1.5, 0.9, 1.8, ch=0.7), st(n1 - 0.05, wn, 1.45, 0.9, 1.7, ch=0.7),
            st(n1 + 0.25, 1.05, 1.45, 0.9, 1.65), st(L + 0.25, 1.0, 1.35, 0.85, 1.4)], 'boss_metal', 0.08)
    for s in (0.8, L - 1.4):                                                         # armour bands
        P.loft([st(s, 1.08, 1.68, 0.9, 2.05, dy=-0.02), st(s + 0.35, 1.08, 1.68, 0.9, 2.05, dy=-0.02)],
               'boss_metal_dark', 0.04)
    for side in (-1, 1):                                                             # layered side lames
        for k in range(3):
            s = 1.2 + k * 1.9
            c = Vector(at(s)) - n * (R.PLATE_T + 1.1) + ac * side * (1.62 + 0.07 * (k % 2))
            P.boxw((0.2, 1.5, 2.1), c, 'boss_trim', 0.05, basis(ac, n, al))
    S = Vector(R.J['shoulder_r'])
    P.ball(S, 1.4, 'boss_metal_dark', u=12, v=8)
    under = lambda s, o=0.0: Vector(at(s)) - n * (R.PLATE_T + 0.9 + 1.9 + 0.25) + ac * o  # noqa: E731
    a, b = Vector((-4.5, 11.2, -1.8)), under(L * 0.45, 0.4)                          # shoulder piston
    P.seg(a, a.lerp(b, 0.55), 0.32, 'boss_metal_dark', n=10, bevel=0.03)
    P.seg(a.lerp(b, 0.5), b, 0.16, 'boss_trim_worn', n=8)
    P.ball(a, 0.42, 'boss_trim')
    P.ball(b, 0.36, 'boss_trim')
    for side in (-1, 1):                                                             # hoses along the sides
        _hose(P, [Vector(at(s)) - n * (R.PLATE_T + 0.55 + 0.25 * math.sin(math.pi * s / L)) +
                  ac * side * 1.78 for s in [L * k / 6 for k in range(7)]])
    js = R.upper_s(R.UPPER_JET)                                                      # steam-jet grille (flush)
    q = Vector(at(js)) + n * 0.005
    P.boxw((1.0, 0.02, 1.0), q, 'vent_grille', 0, basis(ac, n, al))
    for k in range(4):
        P.boxw((1.0, 0.03, 0.06), q + al * (-0.36 + k * 0.24), 'boss_metal_dark', 0, basis(ac, n, al))
    for sd in (-1, 1):
        P.boxw((1.1, 0.03, 0.06), q + al * sd * 0.53, 'warning_emissive', 0, basis(ac, n, al))
    walk_plates(P, 'upperarm_r')
    return [P.to_object(A.coll(scn))]


def build_forearm_r(scn):
    """Right forearm: planted hand and the main ramp from the fingertips up to the elbow cap."""
    P = TP('boss_forearm_r', 'forearm_r')
    at, L, WS = R.fore_at, R.FORE_LEN, R.WRIST_S
    ac, n, al = line_frame(at(0), at(1))
    B = basis(ac, n, al)
    st = lambda s, *d, **k: _shell_st(at, ac, n, s, *d, **k)  # noqa: E731
    # gauntlet shell in segments split by the jump gaps (open slots), dims interpolated wrist -> elbow
    def dims(s):
        t = min(1.0, max(0.0, (s - WS) / (L - WS)))
        return (1.2 + 0.1 * t, 1.4 + 0.4 * t, 0.85 + 0.15 * t, 1.25 + 0.65 * t)
    segs = R.fore_segments()
    for k, (a, b) in enumerate(segs):
        a = WS - 0.3 if k == 0 else a
        b = L + 0.8 if k == len(segs) - 1 else b
        P.loft([st(x, *dims(x)) for x in (a, (a + b) / 2, b)], 'boss_metal', 0.08)
    for g0, gl in R.FORE_GAPS:                                                       # gap: side spars, warning edge
        for sd in (-1, 1):
            p, q = Vector(at(g0 - 0.3)), Vector(at(g0 + gl + 0.3))
            P.seg(p - n * 1.3 + ac * sd * 1.5, q - n * 1.3 + ac * sd * 1.5, 0.35, 'boss_metal_dark', n=8)
        P.boxw((R.W_FORE - 0.2, 0.06, 0.1), Vector(at(g0)) - al * 0.08 + n * 0.01, 'warning_emissive', 0, B)
    for js in R.JET_S:                                                               # steam-jet grilles (flush)
        q = Vector(at(js)) + n * 0.005
        P.boxw((1.5, 0.02, 1.0), q, 'vent_grille', 0, B)
        for k in range(4):
            P.boxw((1.5, 0.03, 0.06), q + al * (-0.36 + k * 0.24), 'boss_metal_dark', 0, B)
        P.boxw((1.6, 0.03, 0.06), q + al * 0.53, 'warning_emissive', 0, B)
        P.boxw((1.6, 0.03, 0.06), q - al * 0.53, 'warning_emissive', 0, B)
    # wrist cuff overlapping hand and gauntlet (no gap at the wrist), glowing seam ring
    P.loft([st(WS - 0.8, 1.5, 1.7, 0.85, 1.45, dy=0.05), st(WS + 0.5, 1.5, 1.75, 0.85, 1.55, dy=0.05)],
           'boss_metal_dark', 0.06)
    P.loft([st(WS + 0.55, 1.42, 1.78, 0.8, 1.6), st(WS + 0.65, 1.42, 1.78, 0.8, 1.6)], 'seam_emissive')
    for s in (WS + 4.0, WS + 8.5, L - 2.0):                                          # armour bands
        P.loft([st(s, 1.35, 1.92, 0.97, 1.98, dy=-0.02), st(s + 0.4, 1.35, 1.92, 0.97, 1.98, dy=-0.02)],
               'boss_metal_dark', 0.04)
    for side in (-1, 1):                                                             # layered side lames
        for k in range(7):
            s = WS + 1.2 + k * 2.1
            c = Vector(at(s)) - n * (R.PLATE_T + 1.15) + ac * side * (1.86 + 0.07 * (k % 2))
            P.boxw((0.22, 1.6, 2.3), c, 'boss_trim', 0.05, B)
    under = lambda s, o=0.0: Vector(at(s)) - n * (R.PLATE_T + 1.0 + 1.9 + 0.3) + ac * o  # noqa: E731
    for side in (-1, 1):                                                             # twin pistons underneath
        a, b = under(WS + 1.8, 0.8 * side), under(L - 1.5, 0.8 * side)
        P.seg(a, a.lerp(b, 0.55), 0.32, 'boss_metal_dark', n=10, bevel=0.03)
        P.seg(a.lerp(b, 0.5), b, 0.16, 'boss_trim_worn', n=8)
        for p in (a, b):
            P.boxw((0.9, 0.7, 0.7), p + n * 0.35, 'boss_trim', 0.05, B)
        _hose(P, [Vector(at(s)) - n * (R.PLATE_T + 0.5 + 0.3 * math.sin(math.pi * (s - WS) / (L - WS))) +
                  ac * side * 1.98 for s in [WS + (L - WS) * k / 8 for k in range(9)]])
    # planted hand: palm on the floor, back sloping up into the wrist (hand plate on top)
    pts = []
    for s in (R.FINGERS_L - 0.15, WS - 0.2):
        for side in (-1, 1):
            g = Vector(at(s))
            for y in (0.02, 0.3):
                pts.append(Vector((g.x, y, g.z)) + ac * side * (R.W_HAND / 2 - 0.05 - (0.12 if y < 0.1 else 0)))
            pts.append(g - n * R.PLATE_T + ac * side * (R.W_HAND / 2 - 0.1))
    P.hull(pts, 'boss_metal', 0.1)
    # four fingers in two segments each, tops = the walk line (collider = one 'fingers' ramp box)
    for k in range(4):
        o = ac * (-1.2 + k * 0.8)
        for s0, s1 in ((0.0, 0.98), (1.04, R.FINGERS_L + 0.1)):
            q = []
            for s in (s0, s1):
                g = Vector(at(s)) + o
                for side in (-1, 1):
                    q += [Vector((g.x, 0.0, g.z)) + ac * side * 0.39, g + ac * side * 0.39]
            P.hull(q, 'boss_metal', 0.05)
        kc = Vector(at(1.01)) + o - n * 0.3
        P.seg(kc - ac * 0.36, kc + ac * 0.36, 0.27, 'boss_metal_dark', n=8)
        P.boxw((0.5, 0.06, 0.5), Vector(at(0.5)) + o - n * 0.02, 'boss_trim_worn', 0, B)
    t0, t1 = Vector(at(2.5)), Vector(at(3.9))                                        # thumb (-across side)
    side = -ac * (R.W_HAND / 2)
    P.hull([Vector((p.x, y, p.z)) + side + ac * d for p in (t0, t1) for y in (0.0, 1.0) for d in (0.1, -0.9)],
           'boss_metal', 0.08)
    # elbow: ball, hinge hub across the arm, pedestal and the octagon cap landing
    E = Vector(R.J['elbow_r'])
    P.ball(E, 1.5, 'boss_metal_dark', u=12, v=8)
    P.seg(E - ac * 2.0, E + ac * 2.0, 1.25, 'boss_metal', n=12, bevel=0.05)
    for sd in (-1, 1):
        P.seg(E + ac * sd * 1.9, E + ac * sd * 2.2, 1.45, 'boss_trim', n=12, bevel=0.04)
        P.seg(E + ac * sd * 2.2, E + ac * sd * 2.3, 0.5, 'boss_trim_worn', n=8)
    cx, cz = R.ELBOW_PLAN
    P.seg((cx, E.y, cz), (cx, R.CAP_TOP - R.CAP_T, cz), 1.1, 'boss_metal_dark', n=8, spin=22.5)
    P.seg((cx, R.CAP_TOP - R.CAP_T, cz), (cx, R.CAP_TOP, cz), R.CAP_R, 'boss_trim', n=8, spin=22.5)
    P.seg((cx, R.CAP_TOP - 0.12, cz), (cx, R.CAP_TOP - 0.05, cz), R.CAP_R + 0.03, 'seam_emissive', n=8, spin=22.5)
    for b in R.blockers():                                                           # elbow-cap railing
        if b['part'] == 'forearm_r':
            Bb = basis(*b['axes'])
            P.boxw(b['size'], b['c'], 'boss_trim', 0.05, Bb)
            P.boxw((b['size'][0] - 0.1, 0.08, b['size'][2] + 0.04), Vector(b['c']) + Vector((0, b['size'][1] / 2, 0)),
                   'warning_emissive', 0, Bb)
    walk_plates(P, 'forearm_r')
    return [P.to_object(A.coll(scn))]


def build_forearm_l(scn):
    P = TP('boss_forearm_l', 'forearm_l')
    E, W = Vector(R.J['elbow_l']), Vector(R.J['wrist_l'])
    P.ball(E, 1.3)
    bone_loft(P, E, W, (1, 0, 0), [(-0.05, 1.0, 1.35, 1.25, 1.3), (0.5, 1.15, 1.65, 1.5, 1.6),
                                   (1.0, 1.1, 1.6, 1.45, 1.5)])
    hinge(P, E, (E - Vector(R.J['shoulder_l'])).cross(W - E), 1.15, 1.25)
    piston(P, E.lerp(W, 0.12) + Vector((-1.3, 0, 0)), E.lerp(W, 0.75) + Vector((-1.4, 0, 0)), 0.25)
    for f in (0.2, 0.5, 0.8):
        P.seg(E.lerp(W, f), E.lerp(W, f + 0.03), 1.55 + 0.3 * f, 'boss_metal_dark', n=8, spin=22.5)
    P.plate_along(E, W, 2.0, 0.35, 1.6, (1, 0, 0), 'boss_trim', frac=(0.1, 0.9))
    P.plate_along(E, W, 0.12, 0.06, 1.8, (1, 0, 0), 'seam_emissive', frac=(0.15, 0.85))
    fist = Vector((7.4, 1.0, 4.8))
    P.boxw((2.6, 2.0, 2.8), fist, 'boss_metal', 0.15)
    for k in range(4):
        P.boxw((0.6, 0.6, 0.5), fist + Vector((-0.95 + k * 0.63, -0.6, 1.4)), 'boss_trim', 0.05)
        kc = fist + Vector((-0.95 + k * 0.63, 0.5, 1.25))
        P.seg(kc - Vector((0.27, 0, 0)), kc + Vector((0.27, 0, 0)), 0.3, 'boss_metal_dark', n=8)  # knuckles
    P.boxw((0.8, 0.9, 1.6), fist + Vector((-1.45, -0.4, 0.4)), 'boss_metal', 0.1)  # thumb
    return [P.to_object(A.coll(scn))]


def leg(part, a, b, r0, r1, side):
    s = -1 if side == 'r' else 1
    a, b = Vector(a), Vector(b)
    P = TP('boss_' + part, part)
    bone_loft(P, a, b, (0, 0.3, 1), [(-0.03, r0 * 0.7, r0, r0 * 0.95, r0), (0.45, r0 * 0.75, r0 * 1.05, r0, r0 * 1.05),
                                     (1.03, r1 * 0.7, r1, r1 * 0.95, r1)])
    for k, fr in enumerate(((0.1, 0.42), (0.36, 0.68), (0.62, 0.92))):            # layered front lames
        P.plate_along(a, b, 1.9 - 0.15 * k, 0.24, r0 * 0.95 + 0.1 * k, (0, 0.3, 1),
                      'boss_trim' if k % 2 == 0 else 'boss_trim_worn', frac=fr)
    hose(P, a.lerp(b, 0.1) + Vector((0.5 * s, 0, -0.9)), a.lerp(b, 0.9) + Vector((0.5 * s, 0, -0.8)), (0.3 * s, -0.2, -0.2))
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
    P.ball(K, 1.15)
    hinge(P, K, (1, 0, 0), 1.1, 1.15)
    hinge(P, An, (1, 0, 0), 0.6, 0.85)
    P.boxw((2.0, 1.4, 1.2), (K[0], K[1] + 0.2, K[2] + 0.9), 'boss_trim', 0.1)   # knee guard
    P.boxw((2.0, 1.0, 2.6), (An[0], 0.5, An[2] - 1.2), 'boss_metal', 0.1)       # foot, toes behind
    P.boxw((1.8, 0.3, 0.6), (An[0], 0.7, An[2] - 2.6), 'boss_trim', 0.05)
    return [P.to_object(A.coll(scn))]


def build_shin_l(scn):
    K, An = R.J['knee_l'], R.J['ankle_l']
    P = leg('shin_l', K, An, 1.1, 0.85, 'l')
    P.ball(K, 1.15)
    hinge(P, K, (1, 0, 0), 1.1, 1.15)
    hinge(P, An, (1, 0, 0), 0.6, 0.85)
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
    visible mesh), ground footprint below y 3 outside 11 m (right forearm exempt), visible triangle total."""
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
            planted = 'forearm_r' in o.name  # the climb ramp: planted hand and forearm reach out by design
            if d[1] < 3 and math.hypot(d[0], d[2]) > 11 and not planted:
                far.append([round(c, 2) for c in d])
    return {'headroom_m': head, 'min_headroom': min(head), 'footprint_violations': far[:10], 'n_far': len(far),
            'tris': sum(A.tris(o) for o in vis)}
