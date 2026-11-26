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
    'torso': q_axis((1, 0, 0), -20),                       # sit up: undo part of the 35 degree forward lean
    'head': q_axis((1, 0, 0), 0),                          # -20 torso + 20 bow
}
# Dormant: the head is retracted 5.2 m into the collar along the torso axis (only crown and visor show);
# the transform slides it out. Needed for a 14-16 m seated silhouette with a 6.6 m head.
SEATED_HEAD_SINK = 5.2
HEAD_TOP_LOCAL = 6.6
SEATED_DIR = {  # cross-legged, knuckles down beside the body
    'thigh_r': (-0.66, -0.2, 0.72), 'shin_r': (0.93, 0.08, 0.1),
    'thigh_l': (0.66, -0.2, 0.72), 'shin_l': (-0.93, 0.1, 0.12),
    'upperarm_r': (-0.66, 0.45, 0.6), 'forearm_r': (0.0, -1.0, 0.0),   # forearms stand as pillars at the sides
    'upperarm_l': (0.75, 0.12, 0.64), 'forearm_l': (0.0, -1.0, 0.0),
}


FOOT_TIP = {'shin_r': (-3.0, 0.5, -8.2), 'shin_l': (3.2, 0.5, 7.4)}


def seated_pose():
    out = {}
    for p in ORDER:
        joint, parent, end = PARTS[p]
        if parent is None:
            out[p] = (SEATED_PELVIS_POS, QI)
            continue
        ppos, prot = out[parent]
        pos = add(ppos, q_rot(prot, sub(J[joint], J[PARTS[parent][0]])))
        if p in SEATED_ROT:
            rot = SEATED_ROT[p]
        else:
            rot = q_between(sub(J[end], J[joint]), SEATED_DIR[p])
            if p in FOOT_TIP:  # twist about the bone so the foot points down, not up
                tip = sub(FOOT_TIP[p], J[joint])
                rot = min((q_mul(q_axis(SEATED_DIR[p], a), rot) for a in range(0, 360, 10)),
                          key=lambda q: q_rot(q, tip)[1])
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
HAND_TOP = 0.95                 # back of the planted right hand
FINGER_TOP = 0.48
COL = (-5.5, 5.6)               # forearm column axis (x, z)
CAP_TOP = 15.15                 # elbow cap landing
CAP_R = 1.6
N_PLATES = 31
RISE = (CAP_TOP - HAND_TOP) / (N_PLATES + 1)
DTHETA = 27.0                   # degrees between plates; path radius 2.4 m -> 1.13 m tread
THETA0 = -18.5                   # first plate angle (0 = front +Z, positive toward +X); plates go toward -X
PLATE_R_IN, PLATE_R_OUT = 1.3, 3.1
PLATE_DEPTH = 1.45              # tangential (overlaps the next plate, so no gaps)
PLATE_T = 0.4
PATH_R = 2.4
PAD = {'min': (-7.4, 15.1, -0.4), 'max': (-3.8, 15.6, 3.2)}
DECK_TOP = 17.0
DECK = {'min': (-4.6, 16.6, -5.5), 'max': (4.6, DECK_TOP, -0.3)}
VENT_X = 2.2
VENT_STAND_Z = -4.6


def plate_frame(i):
    th = math.radians(THETA0 - i * DTHETA)
    d = (math.sin(th), 0.0, math.cos(th))          # radial (outward)
    t = (-math.cos(th), 0.0, math.sin(th))         # walking direction (decreasing theta)
    return th, d, t


def plate_top(i):
    return HAND_TOP + (i + 1) * RISE


def walk_surfaces():
    """Ordered walk surfaces along the route: oriented boxes {name, part, c, ux, uz, size(x, y, z)}.
    ux/uz are unit horizontal axes; size is along (ux, y, uz). Top = c.y + size.y / 2."""
    S = []

    def box(name, part, mn, mx):
        c = mul(add(mn, mx), 0.5)
        S.append({'name': name, 'part': part, 'c': c, 'ux': (1, 0, 0), 'uz': (0, 0, 1),
                  'size': sub(mx, mn)})

    box('fingers', 'forearm_r', (-7.1, 0.0, 9.9), (-4.1, FINGER_TOP, 11.8))
    box('hand', 'forearm_r', (-7.3, 0.35, 5.2), (-3.9, HAND_TOP, 9.9))
    for i in range(N_PLATES):
        th, d, t = plate_frame(i)
        rc = (PLATE_R_IN + PLATE_R_OUT) / 2
        c = (COL[0] + rc * d[0], plate_top(i) - PLATE_T / 2, COL[1] + rc * d[2])
        S.append({'name': 'plate_%02d' % i, 'part': 'forearm_r', 'c': c, 'ux': d, 'uz': t,
                  'size': (PLATE_R_OUT - PLATE_R_IN, PLATE_T, PLATE_DEPTH)})
    # elbow cap: an octagon (circumradius CAP_R) in the model and in the collider
    S.append({'name': 'elbow_cap', 'part': 'forearm_r', 'c': (COL[0], CAP_TOP - 0.15, COL[1]), 'ux': (1, 0, 0),
              'uz': (0, 0, 1), 'size': (2 * CAP_R, 0.3, 2 * CAP_R), 'octagon': CAP_R})
    box('upperarm_walk', 'upperarm_r', (-6.6, CAP_TOP - 0.3, 2.9), (-4.6, CAP_TOP, 4.3))
    box('shoulder_pad', 'torso', PAD['min'], PAD['max'])
    s = (DECK_TOP - PAD['max'][1]) / 3
    box('pad_step_1', 'torso', (-7.0, PAD['max'][1] + s - 0.4, -1.5), (-4.6, PAD['max'][1] + s, -0.4))
    box('pad_step_2', 'torso', (-7.0, PAD['max'][1] + 2 * s - 0.4, -2.6), (-4.6, PAD['max'][1] + 2 * s, -1.5))
    box('back_deck', 'torso', DECK['min'], DECK['max'])
    return S


def top(s):
    return s['c'][1] + s['size'][1] / 2


def contains(s, p, margin=0.0):
    r = (p[0] - s['c'][0], 0.0, p[2] - s['c'][2])
    if 'octagon' in s:
        R = s['octagon'] * math.cos(math.radians(22.5)) + margin  # inradius
        return all(abs(r[0] * math.cos(math.radians(a)) + r[2] * math.sin(math.radians(a))) <= R
                   for a in (0, 45, 90, 135))
    return (abs(dot(r, s['ux'])) <= s['size'][0] / 2 + margin and
            abs(dot(r, s['uz'])) <= s['size'][2] / 2 + margin)


def route_points():
    """Polyline the measurement walks: one point per surface (on the path line)."""
    pts = [(-5.6, FINGER_TOP, 11.3), (-5.6, HAND_TOP, 9.85)]
    for i in range(N_PLATES):
        th, d, t = plate_frame(i)
        pts.append((COL[0] + PATH_R * d[0], plate_top(i), COL[1] + PATH_R * d[2]))
    s = (DECK_TOP - PAD['max'][1]) / 3
    pts += [(COL[0], CAP_TOP, COL[1]), (-5.6, CAP_TOP, 3.6), (-5.8, PAD['max'][1], 1.4),
            (-5.8, PAD['max'][1] + s, -0.95), (-5.8, PAD['max'][1] + 2 * s, -2.05), (-3.0, DECK_TOP, -2.05)]
    return pts


def column_radius(y):
    """Forearm gauntlet radius at height y (kneel), matching titan_parts.build_forearm_r."""
    y0, y1 = J['wrist_r'][1], J['elbow_r'][1]
    t = min(1, max(0, (y - y0) / (y1 - y0)))
    return 1.75 + (1.4 - 1.75) * t


def measure():
    """Walk the route polyline in 2 cm steps; on each segment the surface underfoot is the next surface once
    its footprint covers the point, else the current one. Per surface: rise from the previous one, tread
    walked on it, gap (path length covered by neither, before reaching it), standing width (smallest footprint
    side; plates: outside the forearm), slope (all walk surfaces are flat tops: 0)."""
    S = walk_surfaces()
    pts = route_points()
    tread = [0.0] * len(S)
    gap = [0.0] * len(S)
    for k in range(len(S) - 1):
        a, b = pts[k], pts[k + 1]
        L = math.hypot(b[0] - a[0], b[2] - a[2])
        n = max(1, int(L / 0.02))
        for j in range(n):
            p = lerp(a, b, (j + 0.5) / n)
            if contains(S[k + 1], p):
                tread[k + 1] += L / n
            elif contains(S[k], p):
                tread[k] += L / n
            else:
                gap[k + 1] += L / n
    rows = []
    prev_top = 0.0
    for k, s in enumerate(S):
        t = top(s)
        w = min(s['size'][0], s['size'][2])
        if s['name'].startswith('plate'):
            w = PLATE_R_OUT - max(PLATE_R_IN, column_radius(t))
        elif s['name'].startswith('pad_step'):
            w = s['size'][0]  # across the walking direction (-Z); the 1.1 m side is the tread
        rows.append({'surface': s['name'], 'part': s['part'], 'top_y': round(t, 3), 'rise': round(t - prev_top, 3),
                     'tread': round(tread[k], 2) if k < len(S) - 1 else None, 'gap': round(gap[k], 2),
                     'width': round(w, 2), 'slope_deg': 0})
        prev_top = t
    return rows


def check(rows):
    fails = []
    for r in rows:
        if r['rise'] > 0.5 + 1e-6:
            fails.append('%s rise %.3f > 0.5' % (r['surface'], r['rise']))
        if r['tread'] is not None and r['tread'] < 1.0:
            fails.append('%s tread %.2f < 1.0' % (r['surface'], r['tread']))
        if r['gap'] > 1.5:
            fails.append('%s gap %.2f > 1.5' % (r['surface'], r['gap']))
        if r['width'] < 1.2:
            fails.append('%s width %.2f < 1.2' % (r['surface'], r['width']))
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
    climb = [pts[1]] + pts[2:2 + N_PLATES:3] + pts[2 + N_PLATES:2 + N_PLATES + 3]
    return {
        'safeStart': {'center': r3((-5.6, HAND_TOP, 8.9)), 'radius': 1.5},
        'shoulderCheckpoint': {'pos': r3((-6.0, PAD['max'][1], 1.8))},
        'shoulderZone': {'min': r3((-7.6, 15.0, -5.6)), 'max': r3((4.8, 21.0, 3.4))},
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
