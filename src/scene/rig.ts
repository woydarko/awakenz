// Generated from assets/models/boss_rig.json by assets/source/gen_rig_ts.py. Boss-local DCL axes, boss faces +Z.
// Regenerate when the rig changes; do not hand-edit numbers.
export type RigPose = { pos: [number, number, number]; quat: [number, number, number, number] }
export const RIG_PARTS: Record<string, { file: string; seated: RigPose; kneel: RigPose }> = {
  pelvis: {
    file: 'boss_pelvis.glb',
    seated: { pos: [0.0, 4.4, -1.6], quat: [0.0, 0.0, 0.0, 1.0] },
    kneel: { pos: [0.0, 7.6, -2.4], quat: [0, 0, 0, 1] }
  },
  torso: {
    file: 'boss_torso.glb',
    seated: { pos: [0.0, 5.6, -1.4], quat: [-0.17365, -0.0, -0.0, 0.98481] },
    kneel: { pos: [0.0, 8.8, -2.2], quat: [0, 0, 0, 1] }
  },
  head: {
    file: 'boss_head.glb',
    seated: { pos: [0.0, 9.343, 1.282], quat: [0.0, 0.0, 0.0, 1.0] },
    kneel: { pos: [0.0, 16.6, 1.6], quat: [0, 0, 0, 1] }
  },
  upperarm_r: {
    file: 'boss_upperarm_r.glb',
    seated: { pos: [-5.2, 11.718, 0.204], quat: [0.06409, 0.00454, -0.0316, 0.99743] },
    kneel: { pos: [-5.2, 14.0, 1.4], quat: [0, 0, 0, 1] }
  },
  forearm_r: {
    file: 'boss_forearm_r.glb',
    seated: { pos: [-10.337, 8.766, -10.638], quat: [-0.01768, -0.04076, 0.0186, 0.99884] },
    kneel: { pos: [-10.0, 9.369, -9.0], quat: [0, 0, 0, 1] }
  },
  upperarm_l: {
    file: 'boss_upperarm_l.glb',
    seated: { pos: [5.2, 11.718, 0.204], quat: [-0.36787, -0.3941, 0.50499, 0.67405] },
    kneel: { pos: [5.2, 14.0, 1.4], quat: [0, 0, 0, 1] }
  },
  forearm_l: {
    file: 'boss_forearm_l.glb',
    seated: { pos: [8.597, 12.261, 3.103], quat: [0.23172, 0.0, -0.0331, 0.97222] },
    kneel: { pos: [6.8, 10.2, -0.4], quat: [0, 0, 0, 1] }
  },
  thigh_r: {
    file: 'boss_thigh_r.glb',
    seated: { pos: [-2.6, 4.0, -1.6], quat: [-0.32315, -0.13669, -0.33419, 0.87476] },
    kneel: { pos: [-2.6, 7.2, -2.4], quat: [0, 0, 0, 1] }
  },
  shin_r: {
    file: 'boss_shin_r.glb',
    seated: { pos: [-6.931, 2.687, 3.125], quat: [0.06115, -0.74182, 0.02473, 0.66734] },
    kneel: { pos: [-3.0, 1.3, 0.4], quat: [0, 0, 0, 1] }
  },
  thigh_l: {
    file: 'boss_thigh_l.glb',
    seated: { pos: [2.6, 4.0, -1.6], quat: [0.09401, 0.32629, 0.00446, 0.94057] },
    kneel: { pos: [2.6, 7.2, -2.4], quat: [0, 0, 0, 1] }
  },
  shin_l: {
    file: 'boss_shin_l.glb',
    seated: { pos: [6.715, 2.753, 2.889], quat: [-0.52879, -0.50087, 0.57096, -0.37883] },
    kneel: { pos: [3.0, 7.0, 3.8], quat: [0, 0, 0, 1] }
  }
}
export const RIG_SWEEP = {
  parts: ['upperarm_l', 'forearm_l'],
  pivot: [5.2, 14.0, 1.4] as [number, number, number],
  axis: [0.5774, 0.5774, 0.5774] as [number, number, number],
  fromDeg: -150.0,
  toDeg: -200.0
}
export const RIG_CORES = {
  chest: { part: 'torso', local: [0.0, 1.508, 4.146] as [number, number, number], radius: 0.75 },
  head: { part: 'head', local: [0.0, 6.0, 0.2] as [number, number, number], radius: 0.6 }
}
