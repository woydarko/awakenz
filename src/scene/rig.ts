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
    seated: { pos: [0.0, 5.6, -1.4], quat: [-0.13053, -0.0, -0.0, 0.99144] },
    kneel: { pos: [0.0, 8.8, -2.2], quat: [0, 0, 0, 1] }
  },
  head: {
    file: 'boss_head.glb',
    seated: { pos: [0.0, 9.095, 1.598], quat: [0.0, 0.0, 0.0, 1.0] },
    kneel: { pos: [0.0, 16.6, 1.6], quat: [0, 0, 0, 1] }
  },
  upperarm_r: {
    file: 'boss_upperarm_r.glb',
    seated: { pos: [-5.2, 11.555, 0.731], quat: [0.07662, 0.00038, -0.03553, 0.99643] },
    kneel: { pos: [-5.2, 14.0, 1.4], quat: [0, 0, 0, 1] }
  },
  forearm_r: {
    file: 'boss_forearm_r.glb',
    seated: { pos: [-10.267, 8.917, -10.224], quat: [-0.01327, -0.03063, 0.0142, 0.99934] },
    kneel: { pos: [-10.0, 9.369, -9.0], quat: [0, 0, 0, 1] }
  },
  upperarm_l: {
    file: 'boss_upperarm_l.glb',
    seated: { pos: [5.2, 11.555, 0.731], quat: [-0.31934, -0.2056, 0.15019, 0.91279] },
    kneel: { pos: [5.2, 14.0, 1.4], quat: [0, 0, 0, 1] }
  },
  forearm_l: {
    file: 'boss_forearm_l.glb',
    seated: { pos: [7.984, 8.412, 2.348], quat: [-0.16176, 0.04631, 0.11463, 0.97906] },
    kneel: { pos: [6.8, 10.2, -0.4], quat: [0, 0, 0, 1] }
  },
  thigh_r: {
    file: 'boss_thigh_r.glb',
    seated: { pos: [-2.6, 4.0, -1.6], quat: [-0.35717, 0.0072, -0.03585, 0.93332] },
    kneel: { pos: [-2.6, 7.2, -2.4], quat: [0, 0, 0, 1] }
  },
  shin_r: {
    file: 'boss_shin_r.glb',
    seated: { pos: [-3.254, 1.515, 4.417], quat: [0.00166, 0.00999, -0.00033, 0.99995] },
    kneel: { pos: [-3.0, 1.3, 0.4], quat: [0, 0, 0, 1] }
  },
  thigh_l: {
    file: 'boss_thigh_l.glb',
    seated: { pos: [2.6, 4.0, -1.6], quat: [0.17751, 0.02059, -0.01079, 0.98385] },
    kneel: { pos: [2.6, 7.2, -2.4], quat: [0, 0, 0, 1] }
  },
  shin_l: {
    file: 'boss_shin_l.glb',
    seated: { pos: [3.221, 1.639, 4.117], quat: [0.74896, -0.23581, -0.2565, 0.56361] },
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
