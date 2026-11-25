"""Awakenz titan: arm builder shared by boss_arm_l.py and boss_arm_r.py.
Origin = shoulder pivot. Arm hangs along -Z. Built as the LEFT arm (boss left = Blender +X, DCL -X);
the right arm is the same build mirrored across X. Palm faces Blender -Y (front), so swinging the arm
forward 90 degrees turns the open palm up (climb route: open palm, forearm ramp).
"""
import awk_common as A


def build_arm(scene_name, glb_name, mirror):
    scn = A.build_scene(scene_name)
    P = A.Part(glb_name[:-4])
    # shoulder ball and pauldron
    P.cyl(0.9, 1.0, (0.2, 0, 0), (0, 90, 0), 'boss_metal_dark')
    P.frustum((2.2, 2.6), (1.6, 2.0), 1.2, (0.6, 0, 0.55), (0, 15, 0), 'boss_metal', bevel=0.1)
    P.box((2.3, 2.7, 0.15), (0.6, 0, -0.1), (0, 15, 0), 'boss_trim', bevel=0.03)
    P.rivets([(0.6 + dx, dy, 1.17 - 0.27 * dx) for dx in (-0.55, 0.55) for dy in (-0.75, 0, 0.75)],
             rot=(0, 15, 0))
    # upper arm, bicep plate, elbow
    P.frustum((1.0, 1.0), (1.3, 1.3), 2.6, (0.7, 0, -1.9), mat='boss_metal', bevel=0.06)
    P.box((0.25, 1.1, 1.8), (1.3, 0, -1.9), mat='boss_trim', bevel=0.04)
    P.cyl(0.65, 1.3, (0.7, 0, -3.5), (0, 90, 0), 'boss_metal_dark')
    # gauntlet forearm, ramp armour on the palm side, pistons
    P.frustum((1.7, 1.8), (1.3, 1.4), 2.6, (0.7, 0, -5.0), mat='boss_metal', bevel=0.08)
    P.box((1.5, 0.25, 2.4), (0.7, -0.95, -5.0), mat='boss_trim', bevel=0.04)
    for z in (-4.2, -4.8, -5.4, -6.0):
        P.box((1.3, 0.08, 0.1), (0.7, -1.1, z), mat='boss_metal_dark')
    for dx in (-0.85, 0.85):
        P.cyl(0.12, 2.4, (0.7 + dx, 0.5, -5.0), mat='boss_metal_dark', n=8)
    # wrist, palm, palm pad
    P.cyl(0.5, 1.0, (0.7, 0, -6.55), (0, 90, 0), 'boss_metal_dark', n=12)
    P.box((1.8, 0.5, 1.6), (0.7, 0, -7.5), mat='boss_metal', bevel=0.06)
    P.box((1.5, 0.1, 1.3), (0.7, -0.28, -7.5), mat='boss_metal_dark')
    # open fingers with knuckles, thumb on the inner side
    for i in range(4):
        fx = 0.7 + (i - 1.5) * 0.45
        P.cyl(0.2, 0.36, (fx, 0, -8.35), (0, 90, 0), 'boss_metal_dark', n=8)
        P.box((0.35, 0.4, 1.1), (fx, 0, -8.95), mat='boss_metal', bevel=0.04)
    P.box((0.35, 0.4, 0.9), (-0.4, -0.1, -7.6), (0, -30, 0), 'boss_metal', bevel=0.04)
    if mirror:
        P.mirror_x()
    arm = P.to_object(A.coll(scn))
    return {'tris': A.tris(arm)}
