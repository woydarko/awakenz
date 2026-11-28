"""Awakenz kneeling titan: pose, climb route, anchors and route measurement. Pure Python (no bpy), so it
runs both inside Blender (imported by titan_parts.py) and outside:

    python assets/source/titan_rig.py            # writes assets/models/boss_rig.json, prints the route table

Axes: DCL boss-local (x right, y up, z forward), metres, origin on the floor under the pelvis, boss faces +Z,
boss right = -X. Every part is AUTHORED IN THE KNEELING POSE with rotation 0: its GLB origin is its joint, so
kneel pos = joint and kneel rot = identity. The seated pose rotates whole parts about their joints (FK chain).
Rotations: quaternions (x, y, z, w) and Euler degrees for Quaternion.fromEulerDegrees (Unity order: q = qY qX qZ).
"""
import json
import math
import os

# ---------------------------------------------------------------- small vector / quaternion helpers


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def mul(a, s):
    return tuple(x * s for x in a)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    return math.sqrt(dot(a, a))


def unit(a):
    n = norm(a)
    return mul(a, 1 / n)


def lerp(a, b, t):
    return add(a, mul(sub(b, a), t))


QI = (0.0, 0.0, 0.0, 1.0)  # (x, y, z, w)


def q_axis(axis, deg):
    ax = unit(axis)
    h = math.radians(deg) / 2
    s = math.sin(h)
    return (ax[0] * s, ax[1] * s, ax[2] * s, math.cos(h))


def q_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
            aw * bw - ax * bx - ay * by - az * bz)


def q_mat(q):
    x, y, z, w = q
    return ((1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)),
            (2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)),
            (2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)))


def q_rot(q, v):
    return tuple(dot(row, v) for row in q_mat(q))


def q_between(a, b):
    """Shortest-arc rotation taking direction a to direction b."""
    a, b = unit(a), unit(b)
    c = cross(a, b)
    d = dot(a, b)
    if d < -0.9999:
        return q_axis((1, 0, 0) if abs(a[0]) < 0.9 else (0, 1, 0), 180)
    q = (c[0], c[1], c[2], 1 + d)
    n = math.sqrt(sum(x * x for x in q))
    return tuple(x / n for x in q)


def q_euler_unity(q):
    """Euler degrees (x, y, z) such that Quaternion.fromEulerDegrees(x, y, z) == q (M = Ry Rx Rz)."""
    m = q_mat(q)
    x = math.asin(max(-1.0, min(1.0, -m[1][2])))
    if abs(m[1][2]) < 0.9999:
        y = math.atan2(m[0][2], m[2][2])
        z = math.atan2(m[1][0], m[1][1])
    else:  # gimbal lock: put everything in y
        y = math.atan2(-m[2][0], m[0][0])
        z = 0.0
    return tuple(round(math.degrees(a), 3) for a in (x, y, z))


def r3(v, n=3):
    return [round(c, n) for c in v]


# ---------------------------------------------------------------- kneeling pose (= authored pose) joints

J = {
    'pelvis': (0.0, 7.6, -2.4),
    'waist': (0.0, 8.8, -2.2),       # torso origin
    'neck': (0.0, 16.6, 1.6),        # head origin
    'shoulder_r': (-5.2, 14.0, 1.4),
    'elbow_r': (-5.5, 13.6, 5.6),
    'wrist_r': (-5.5, 1.9, 5.6),
    'shoulder_l': (5.2, 14.0, 1.4),
    'elbow_l': (6.8, 10.2, -0.4),
    'wrist_l': (7.4, 1.9, 3.8),
    'hip_r': (-2.6, 7.2, -2.4),
    'knee_r': (-3.0, 1.3, 0.4),
    'ankle_r': (-3.0, 1.1, -5.6),
    'hip_l': (2.6, 7.2, -2.4),
    'knee_l': (3.0, 7.0, 3.8),
    'ankle_l': (3.2, 1.6, 4.4),
}

# part: (origin joint, parent part, bone end joint used for the seated direction)
PARTS = {
    'pelvis': ('pelvis', None, None),
    'torso': ('waist', 'pelvis', None),
    'head': ('neck', 'torso', None),
    'upperarm_r': ('shoulder_r', 'torso', 'elbow_r'),
    'forearm_r': ('elbow_r', 'upperarm_r', 'wrist_r'),
    'upperarm_l': ('shoulder_l', 'torso', 'elbow_l'),
    'forearm_l': ('elbow_l', 'upperarm_l', 'wrist_l'),
    'thigh_r': ('hip_r', 'pelvis', 'knee_r'),
    'shin_r': ('knee_r', 'thigh_r', 'ankle_r'),
    'thigh_l': ('hip_l', 'pelvis', 'knee_l'),
    'shin_l': ('knee_l', 'thigh_l', 'ankle_l'),
}
ORDER = list(PARTS)


def glb(part):
    return 'boss_%s.glb' % part


# ---------------------------------------------------------------- seated (dormant) pose
# World rotations of each part in the seated pose. Limbs: shortest arc from the kneel bone direction to the
# seated bone direction. Positions follow by FK from the parent, so joints stay connected.
SEATED_PELVIS_POS = (0.0, 4.4, -1.6)
SEATED_ROT = {
    'pelvis': QI,
    'torso': q_axis((1, 0, 0), -15),                       # hunched: keeps 20 of the 35 degree forward lean
    'head': q_axis((1, 0, 0), 0),                          # -20 torso + 20 bow
}
# Dormant: the head is retracted 5.2 m into the collar along the torso axis (only crown and visor show);
# the transform slides it out. Needed for a 14-16 m seated silhouette with a 6.6 m head.
SEATED_HEAD_SINK = 5.2
HEAD_TOP_LOCAL = 6.6
SEATED_DIR = {  # dormant kneel-sit: knees forward on the floor, shins folded back under the hips, knuckles down
    'thigh_r': (-0.1, -0.38, 0.92), 'shin_r': (-0.02, -0.03, -1.0),
    'thigh_l': (0.1, -0.38, 0.92), 'shin_l': (0.02, 0.15, -1.0),
    # upperarm_r / forearm_r: solved in planted_arm() so the right hand stays where it is planted when kneeling
    'upperarm_l': (0.62, -0.7, 0.36), 'forearm_l': (0.3, -0.66, 0.69),
}


FOOT_TIP = {'shin_r': (-3.0, 0.5, -8.2), 'shin_l': (3.2, 0.5, 7.4)}
UP_REF = {'upperarm_r': (0.0, 1.0, 0.0), 'forearm_r': (0.0, 1.0, 0.0)}  # kneel-world up (plate normals ~ up)


def planted_arm(shoulder):
    """Seated right-arm bone directions: the elbow is the point closest to the kneel elbow that keeps both bone
    lengths with the wrist at its kneel position (the planted hand does not move in the transform)."""
    S, E, W = J['shoulder_r'], J['elbow_r'], J['wrist_r']
    r1, r2 = norm(sub(E, S)), norm(sub(W, E))
    ax = unit(sub(W, shoulder))
    d = norm(sub(W, shoulder))
    a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
    h = math.sqrt(max(0.0, r1 * r1 - a * a))
    c = add(shoulder, mul(ax, a))
    t = unit(cross(ax, (0.0, 1.0, 0.0)))
    b = cross(ax, t)
    ring = [add(c, add(mul(t, h * math.cos(math.radians(k))), mul(b, h * math.sin(math.radians(k)))))
            for k in range(360)]
    e = min(ring, key=lambda p: norm(sub(p, E)))
    return {'upperarm_r': unit(sub(e, shoulder)), 'forearm_r': unit(sub(W, e))}


def seated_pose():
    out = {}
    for p in ORDER:
        joint, parent, end = PARTS[p]
        if parent is None:
            out[p] = (SEATED_PELVIS_POS, QI)
            continue
        ppos, prot = out[parent]
        pos = add(ppos, q_rot(prot, sub(J[joint], J[PARTS[parent][0]])))
        if p == 'upperarm_r':
            SEATED_DIR.update(planted_arm(pos))
        if p in SEATED_ROT:
            rot = SEATED_ROT[p]
        else:
            rot = q_between(sub(J[end], J[joint]), SEATED_DIR[p])
            if p in FOOT_TIP:  # twist about the bone so the foot lies on the floor (sole down)
                tip = sub(FOOT_TIP[p], J[joint])
                rot = min((q_mul(q_axis(SEATED_DIR[p], a), rot) for a in range(0, 360, 5)),
                          key=lambda q: abs(pos[1] + q_rot(q, tip)[1] - 0.5))
            elif p in UP_REF:  # twist about the bone so the armour plates face up
                rot = max((q_mul(q_axis(SEATED_DIR[p], a), rot) for a in range(0, 360, 5)),
                          key=lambda q: q_rot(q, UP_REF[p])[1])
        if p == 'head':
            pos = add(pos, q_rot(out['torso'][1], (0.0, -SEATED_HEAD_SINK, 0.0)))
        out[p] = (pos, rot)
    return out


def kneel_pose():
    return {p: (J[PARTS[p][0]], QI) for p in ORDER}


def to_world(pose, part, local_pt):
    pos, rot = pose[part]
    return add(pos, q_rot(rot, local_pt))


def local(part, world_kneel_pt):
    return sub(world_kneel_pt, J[PARTS[part][0]])


# ---------------------------------------------------------------- climb route (kneel pose, world coords)
# The right arm is a long crane arm. Kneeling, its hand is planted on the floor behind-left of the body and the
# forearm is a straight RAMP rising at RAMP_DEG to the elbow (behind-right, high); the upper arm is a second ramp
# rising to the back edge of the right shoulder pad. Walk surfaces are flat armour plates lying on the arm's top
# (tilted with the ramp, abutting, no lips). Shoulder pad -> 2 steps on its inner strip -> back deck.
RAMP_DEG = 29.0
T_RAMP = math.tan(math.radians(RAMP_DEG))
ELBOW_PLAN = (-10.0, -9.0)        # elbow joint (x, z)
FORE_DEG = 95.0                   # plan heading cap -> hand (0 = +Z, 90 = +X)
CAP_R = 1.6                       # elbow cap octagon circumradius
CAP_IN = CAP_R * math.cos(math.radians(22.5))
CAP_T = 0.3
Y_TIP = 0.35                      # walk height at the fingertips (on the floor)
PLATE_T = 0.3
PAD = {'min': (-7.6, 15.1, -0.4), 'max': (-3.0, 15.6, 3.2)}
PAD_TOP = PAD['max'][1]
# pad -> deck: a ramp lying on the pad along the deck's front edge, rising toward +X from the upper-arm arrival
PAD_RAMP = {'x0': -5.7, 'x1': -3.0, 'z': (-0.3, 1.4)}
DECK_TOP = 17.0
DECK = {'min': (-4.6, 16.6, -5.5), 'max': (4.6, DECK_TOP, -0.3)}
VENT_X = 2.2
VENT_STAND_Z = -4.6
FINGERS_L, HAND_L = 2.0, 2.4      # horizontal lengths along the forearm line from the tip
W_FINGERS, W_HAND, W_FORE, W_UPPER = 3.2, 3.4, 2.6, 2.2
FORE_PLATE = 1.6                  # target horizontal plate length
UPPER_PLATE = 1.6
FORE_GAPS = [(10.0, 0.84), (14.2, 0.84)]   # jump gaps on the forearm: (start s, horizontal length); rise ~0.47
JET_S = (7.8, 16.3)                         # coordinator steam-jet spots on the forearm (vent grilles, walkable)
NARROW = {'upper_02': 1.3, 'upper_03': 1.3}  # narrow ridge section on the upper arm (width)
UPPER_JET = (-8.0, 13.0, -4.7)              # coordinator steam jet on the right upper arm (flush grille)
DECK_RAIL_H, DECK_RAIL_T = 1.0, 0.25

_S = J['shoulder_r']
_u = unit((_S[0] - ELBOW_PLAN[0], 0.0, _S[2] - ELBOW_PLAN[1]))       # plan: elbow -> shoulder
_f = (math.sin(math.radians(FORE_DEG)), 0.0, math.cos(math.radians(FORE_DEG)))  # plan: elbow -> hand
_E0 = (ELBOW_PLAN[0], 0.0, ELBOW_PLAN[1])
D_PT = add((_S[0], 0.0, _S[2]), mul(_u, -(_S[2] - PAD['min'][2]) / _u[2]))   # upper-arm ramp meets pad back edge
C_PT = add(_E0, mul(_u, CAP_IN))
UPPER_LEN = norm(sub(D_PT, C_PT))
CAP_TOP = PAD_TOP - UPPER_LEN * T_RAMP
B_PT = add(_E0, mul(_f, CAP_IN))
FORE_LEN = (CAP_TOP - Y_TIP) / T_RAMP                                  # horizontal, tip -> cap edge
A_PT = add(B_PT, mul(_f, FORE_LEN))                                    # fingertips (plan)
G = mul(_f, -1.0)                                                      # walking direction on the forearm
U_DIR = _u


def fore_at(s, dy=0.0):
    """Point on the forearm walk line, s metres (horizontal) from the fingertips toward the elbow."""
    p = add(A_PT, mul(G, s))
    return (p[0], Y_TIP + s * T_RAMP + dy, p[2])


def upper_at(s, dy=0.0):
    """Point on the upper-arm walk line, s metres (horizontal) from the cap edge toward the pad."""
    p = add(C_PT, mul(_u, s))
    return (p[0], CAP_TOP + s * T_RAMP + dy, p[2])


WRIST_S = FINGERS_L + HAND_L
J['elbow_r'] = (ELBOW_PLAN[0], round(CAP_TOP - CAP_T - 1.5, 3), ELBOW_PLAN[1])
_w = fore_at(WRIST_S)
J['wrist_r'] = (round(_w[0], 3), round(_w[1] - 1.25, 3), round(_w[2], 3))


def _splits(total, target):
    n = max(1, round(total / target))
    return [total * k / n for k in range(n + 1)]


def walk_surfaces():
    """Ordered walk surfaces along the route. Flat boxes: {name, part, c, ux, uz, size(x, y, z)} (top = c.y +
    size.y / 2). Ramps: {name, part, ramp: (p0, p1), w, t}: p0/p1 = top-centre of the low and high edge."""
    S = []

    def box(name, part, mn, mx):
        S.append({'name': name, 'part': part, 'c': mul(add(mn, mx), 0.5), 'ux': (1, 0, 0), 'uz': (0, 0, 1),
                  'size': sub(mx, mn)})

    def ramp(name, part, p0, p1, w):
        S.append({'name': name, 'part': part, 'ramp': (p0, p1), 'w': w, 't': PLATE_T})

    ramp('fingers', 'forearm_r', fore_at(0.0), fore_at(FINGERS_L), W_FINGERS)
    ramp('hand', 'forearm_r', fore_at(FINGERS_L), fore_at(WRIST_S), W_HAND)
    i = 0
    for a, b in fore_segments():
        cuts = [a + d for d in _splits(b - a, FORE_PLATE)]
        for k in range(len(cuts) - 1):
            ramp('fore_%02d' % i, 'forearm_r', fore_at(cuts[k]), fore_at(cuts[k + 1]), W_FORE)
            i += 1
    # elbow cap: an octagon (circumradius CAP_R) in the model and in the collider
    S.append({'name': 'elbow_cap', 'part': 'forearm_r', 'c': (_E0[0], CAP_TOP - CAP_T / 2, _E0[2]), 'ux': (1, 0, 0),
              'uz': (0, 0, 1), 'size': (2 * CAP_R, CAP_T, 2 * CAP_R), 'octagon': CAP_R})
    cuts = _splits(UPPER_LEN, UPPER_PLATE)
    for i in range(len(cuts) - 1):
        nm = 'upper_%02d' % i
        ramp(nm, 'upperarm_r', upper_at(cuts[i]), upper_at(cuts[i + 1]), NARROW.get(nm, W_UPPER))
    box('shoulder_pad', 'torso', PAD['min'], PAD['max'])
    zc = sum(PAD_RAMP['z']) / 2
    ramp('pad_ramp', 'torso', (PAD_RAMP['x0'], PAD_TOP, zc), (PAD_RAMP['x1'], DECK_TOP, zc),
         PAD_RAMP['z'][1] - PAD_RAMP['z'][0])
    box('back_deck', 'torso', DECK['min'], DECK['max'])
    return S


def fore_segments():
    """Forearm plate runs (s ranges) between the jump gaps."""
    out, a = [], WRIST_S
    for g0, gl in FORE_GAPS:
        out.append((a, g0))
        a = g0 + gl
    out.append((a, FORE_LEN))
    return out


def deck_rails():
    """Back-deck railing boxes (min, max): just outside the back edge and both sides, and along the front edge
    except x -4.6..-3.0 where the pad ramp steps onto the deck."""
    (x0, _, z0), (x1, y, z1) = DECK['min'], DECK['max']
    t, h = DECK_RAIL_T, DECK_RAIL_H
    return [((x0 - t, y - 0.4, z0 - t), (x1 + t, y + h, z0)),        # back, outside z -5.5
            ((x0 - t, y - 0.4, z0), (x0, y + h, z1)),                # right side
            ((x1, y - 0.4, z0), (x1 + t, y + h, z1)),                # left side
            ((PAD_RAMP['x1'], y - 0.4, z1), (x1 + t, y + h, z1 + t))]  # front, ramp entry left open


def upper_s(p):
    """Horizontal distance along the upper-arm walk line from the cap edge to the projection of p."""
    return dot(sub((p[0], 0.0, p[2]), C_PT), _u)


def cap_rails():
    """Elbow-cap railing: octagon edges (outward normal heading, degrees) away from both arm ramps."""
    def ang(d):
        return math.degrees(math.atan2(d[0], d[2])) % 360
    open_dirs = (ang(_f), ang(_u))
    keep = []
    for k in range(8):
        a = k * 45.0
        if all(min(abs(a - o), 360 - abs(a - o)) > 42 for o in open_dirs):
            keep.append(a)
    return keep


RAIL_H, RAIL_T = 1.1, 0.25


def blockers():
    """Solid collider boxes that are not on the route: torso body under the deck, a shoulder shelf (top = pad
    top) closing the gap between the upper arm and the body, and the elbow-cap railing.
    {part, c, axes (ux, uy, uz), size}."""
    X, Y, Z = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)

    def mm(part, mn, mx):
        return {'part': part, 'c': mul(add(mn, mx), 0.5), 'axes': (X, Y, Z), 'size': sub(mx, mn)}
    out = [mm('torso', (-4.8, 9.0, -5.9), (4.8, DECK['min'][1], -0.4)),
           mm('torso', (-5.6, 9.0, -5.5), (-4.6, PAD_TOP, -0.4))]
    for mn, mx in deck_rails():
        out.append(mm('torso', mn, mx))
    ri = CAP_R * math.cos(math.radians(22.5))
    side = 2 * CAP_R * math.sin(math.radians(22.5))
    for a in cap_rails():
        n = (math.sin(math.radians(a)), 0.0, math.cos(math.radians(a)))
        t = (n[2], 0.0, -n[0])
        c = (_E0[0] + n[0] * (ri - RAIL_T / 2), CAP_TOP + RAIL_H / 2, _E0[2] + n[2] * (ri - RAIL_T / 2))
        out.append({'part': 'forearm_r', 'c': c, 'axes': (t, Y, n), 'size': (side + 0.2, RAIL_H, RAIL_T)})
    return out


def ramp_frame(s):
    """Unit axes of a ramp plate: across (horizontal), normal (up-ish), along (p0 -> p1), and its box centre."""
    p0, p1 = s['ramp']
    al = unit(sub(p1, p0))
    ac = unit(cross((0.0, 1.0, 0.0), al))
    n = cross(al, ac)
    if n[1] < 0:
        ac = mul(ac, -1)
        n = mul(n, -1)
    c = add(mul(add(p0, p1), 0.5), mul(n, -s['t'] / 2))
    return ac, n, al, c


def _plan(s):
    p0, p1 = s['ramp']
    d = (p1[0] - p0[0], 0.0, p1[2] - p0[2])
    L = norm(d)
    return p0, mul(d, 1 / L), L


def top_at(s, p):
    if 'ramp' not in s:
        return s['c'][1] + s['size'][1] / 2
    p0, d, L = _plan(s)
    t = dot(sub(p, p0), d) / L
    return p0[1] + t * (s['ramp'][1][1] - p0[1])


def top(s):
    return s['ramp'][1][1] if 'ramp' in s else s['c'][1] + s['size'][1] / 2


def slope_deg(s):
    if 'ramp' not in s:
        return 0.0
    p0, d, L = _plan(s)
    return math.degrees(math.atan2(s['ramp'][1][1] - p0[1], L))


def contains(s, p, margin=0.0):
    if 'ramp' in s:
        p0, d, L = _plan(s)
        r = sub(p, p0)
        along = dot(r, d)
        across = r[0] * d[2] - r[2] * d[0]
        return -margin <= along <= L + margin and abs(across) <= s['w'] / 2 + margin
    r = (p[0] - s['c'][0], 0.0, p[2] - s['c'][2])
    if 'octagon' in s:
        R = s['octagon'] * math.cos(math.radians(22.5)) + margin  # inradius
        return all(abs(r[0] * math.cos(math.radians(a)) + r[2] * math.sin(math.radians(a))) <= R
                   for a in (0, 45, 90, 135))
    return (abs(dot(r, s['ux'])) <= s['size'][0] / 2 + margin and
            abs(dot(r, s['uz'])) <= s['size'][2] / 2 + margin)


def route_points():
    """Polyline the measurement walks: one point per surface, on its walk line."""
    pts = []
    for s in walk_surfaces():
        if not pts:  # start at the fingertips, on the floor end of the first ramp
            pts.append(fore_at(0.02))
            continue
        if 'ramp' in s:
            pts.append(mul(add(*s['ramp']), 0.5))
        elif s['name'] == 'elbow_cap':
            pts.append((_E0[0], CAP_TOP, _E0[2]))
        elif s['name'] == 'shoulder_pad':
            pts.append((-6.2, PAD_TOP, 0.9))
        elif s['name'] == 'back_deck':
            pts.append((-3.0, DECK_TOP, -1.0))
    return pts


def measure():
    """Walk the route polyline in 2 cm steps; on each segment the surface underfoot is the next surface once
    its footprint covers the point, else the current one. Per surface: rise = step up from the previous surface
    where the walk crosses onto it (floor for the first), tread = path length walked on it, gap = path length on
    neither before it, width = standing width across the path, slope = ramp angle (flat tops 0)."""
    S = walk_surfaces()
    pts = route_points()
    assert len(pts) == len(S)
    tread = [0.0] * len(S)
    gap = [0.0] * len(S)
    rise = [top_at(S[0], pts[0])] + [None] * (len(S) - 1)
    last = top_at(S[0], pts[0])           # height of the last point that had a surface underfoot
    for k in range(len(S) - 1):
        a, b = pts[k], pts[k + 1]
        L = math.hypot(b[0] - a[0], b[2] - a[2])
        n = max(1, int(L / 0.02))
        for j in range(n):
            p = lerp(a, b, (j + 0.5) / n)
            if contains(S[k + 1], p):
                if rise[k + 1] is None:
                    rise[k + 1] = top_at(S[k + 1], p) - last
                last = top_at(S[k + 1], p)
                tread[k + 1] += L / n
            elif contains(S[k], p):
                last = top_at(S[k], p)
                tread[k] += L / n
            else:
                gap[k + 1] += L / n
    rows = []
    for k, s in enumerate(S):
        if 'ramp' in s:
            w = s['w']
        else:
            w = min(s['size'][0], s['size'][2])
        rows.append({'surface': s['name'], 'part': s['part'], 'top_y': round(top(s), 3),
                     'rise': round(rise[k] if rise[k] is not None else 99.0, 3),
                     'tread': round(tread[k], 2) if k < len(S) - 1 else None, 'gap': round(gap[k], 2),
                     'width': round(w, 2), 'slope_deg': round(slope_deg(s), 1)})
    return rows


def check(rows):
    """Walk rules: slope <= 30 deg (ramps) or flat with tread >= 1 m; rise <= 0.5 m; gap <= 1.5 m; width >= 1.2 m."""
    fails = []
    for r in rows:
        if r['rise'] > 0.5 + 1e-6:
            fails.append('%s rise %.3f > 0.5' % (r['surface'], r['rise']))
        if r['gap'] > 0 and r['tread'] is not None and r['tread'] < 1.2:
            fails.append('%s landing %.2f < 1.2 after a gap' % (r['surface'], r['tread']))
        if r['tread'] is not None and r['tread'] < 1.0 and r['slope_deg'] == 0:
            fails.append('%s tread %.2f < 1.0' % (r['surface'], r['tread']))
        if r['gap'] > 1.5:
            fails.append('%s gap %.2f > 1.5' % (r['surface'], r['gap']))
        if r['width'] < 1.2:
            fails.append('%s width %.2f < 1.2' % (r['surface'], r['width']))
        if r['slope_deg'] > 30:
            fails.append('%s slope %.1f > 30' % (r['surface'], r['slope_deg']))
    return fails


# ---------------------------------------------------------------- left-arm sweep and anchors
SWEEP_PARTS = ['upperarm_l', 'forearm_l']
SWEEP_AXIS = (1.0, 1.0, 1.0)    # through the left shoulder; searched so the forearm crosses the back deck
SWEEP_FROM, SWEEP_TO = -150.0, -200.0

HEAD_CORE_LOCAL = (0.0, 6.0, 0.2)     # head-local centre, on the crown, facing up/back toward the deck
HEAD_CORE_R = 0.6
CHEST_CORE_R = 0.75


def chest_core_world_kneel():
    ax = unit(sub(J['shoulder_r'], J['waist'])[1:])  # torso axis in (y, z)
    axis = (0.0, ax[0], ax[1])
    fwd = (0.0, -ax[1], ax[0])
    return add(add(J['waist'], mul(axis, 3.6)), mul(fwd, 2.55))


def anchors(seated):
    kneel = kneel_pose()
    chest_local = local('torso', chest_core_world_kneel())
    pts = route_points()
    names = [s['name'] for s in walk_surfaces()]
    climb = [fore_at(0.3)] + pts[1:]   # one point per walk surface, fingertips -> back deck
    return {
        'safeStart': {'center': r3(fore_at(3.0)), 'radius': 1.5},
        'shoulderCheckpoint': {'pos': r3((-6.0, PAD_TOP, 1.8))},
        'shoulderZone': {'min': r3((-7.8, 15.0, -5.6)), 'max': r3((4.8, 21.0, 3.4))},
        'ventPlates': [r3((-VENT_X, DECK_TOP, VENT_STAND_Z)), r3((VENT_X, DECK_TOP, VENT_STAND_Z))],
        'steamZones': [{'min': r3((x - 1.1, DECK_TOP - 0.4, -5.5)), 'max': r3((x + 1.1, DECK_TOP + 3.5, -3.5))}
                       for x in (-VENT_X, VENT_X)],
        'armZone': {'min': r3((-4.6, DECK_TOP - 0.4, -5.5)), 'max': r3((4.6, DECK_TOP + 3.0, -0.3))},
        'headCore': {'center': r3(to_world(kneel, 'head', HEAD_CORE_LOCAL)), 'radius': HEAD_CORE_R,
                     'part': 'head', 'local': r3(HEAD_CORE_LOCAL)},
        'chestCore': {'kneel': r3(to_world(kneel, 'torso', chest_local)),
                      'seated': r3(to_world(seated, 'torso', chest_local)),
                      'radius': CHEST_CORE_R, 'part': 'torso', 'local': r3(chest_local)},
        'climbPath': [r3(p) for p in climb],
        'jumpGaps': [{'from': r3(fore_at(g0)), 'to': r3(fore_at(g0 + gl))} for g0, gl in FORE_GAPS],
        'padRamp': {'from': r3(walk_surfaces()[names.index('pad_ramp')]['ramp'][0]),
                    'to': r3(walk_surfaces()[names.index('pad_ramp')]['ramp'][1]), 'width': 1.7},
    }


def sweep_pose(deg):
    """World transform of each swept part at sweep angle deg (applied on top of the kneel pose)."""
    q = q_axis(SWEEP_AXIS, deg)
    piv = J['shoulder_l']
    return {p: (add(piv, q_rot(q, sub(J[PARTS[p][0]], piv))), q) for p in SWEEP_PARTS}


def rig():
    seated = seated_pose()
    parts = {}
    for p in ORDER:
        spos, srot = seated[p]
        parts[p] = {'file': glb(p),
                    'seated': {'pos': r3(spos), 'rot': list(q_euler_unity(srot)), 'quat': r3(srot, 5)},
                    'kneel': {'pos': r3(J[PARTS[p][0]]), 'rot': [0, 0, 0], 'quat': [0, 0, 0, 1]}}
    return {
        'about': 'Awakenz titan rig. Boss-local DCL axes (x right, y up, z forward; boss faces +Z, boss right = -X), '
                 'metres, degrees. Parts are flat (not parented): set each entity to pos/rot of the pose. rot = '
                 'Euler for Quaternion.fromEulerDegrees(x, y, z); quat = the same rotation as (x, y, z, w). '
                 'Generated by assets/source/titan_rig.py.',
        'parts': parts,
        'sweep': {'parts': SWEEP_PARTS, 'part': 'upperarm_l', 'pivot': r3(J['shoulder_l']),
                  'axis': r3(unit(SWEEP_AXIS), 4), 'fromDeg': SWEEP_FROM, 'toDeg': SWEEP_TO,
                  'note': 'rotate every listed part about pivot/axis from its kneel transform: '
                          'pos = pivot + R(kneelPos - pivot), rot = R. 0 -> fromDeg = raise (telegraph), '
                          'fromDeg -> toDeg = sweep across the back deck.'},
        'anchors': anchors(seated),
    }


if __name__ == '__main__':
    repo = os.environ.get('AWK_REPO', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    rows = measure()
    for r in rows:
        print('%-14s %-11s top %6.2f rise %5.2f tread %5s gap %4.2f width %4.2f' % (
            r['surface'], r['part'], r['top_y'], r['rise'], r['tread'], r['gap'], r['width']))
    print('FAILS:', check(rows) or 'none')
    out = os.path.join(repo, 'assets', 'models', 'boss_rig.json')
    with open(out, 'w', newline='\n') as f:
        json.dump(rig(), f, indent=2)
        f.write('\n')
    print('wrote', os.path.normpath(out))
