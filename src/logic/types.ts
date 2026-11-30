export type Vec3 = { x: number; y: number; z: number }
export type Phase = 'idle' | 'intro' | 'p1' | 'transform' | 'p2' | 'final' | 'overload' | 'collapse' | 'victory'
export type Lance = { platform: number; remainingMs: number }
export type CheckpointId = 'arena' | 'foot' | 'shoulder'
export type AttackKind = 'ring' | 'slam' | 'rain' | 'smash'
export interface Pylon {
  charge: number // 0..1
  charged: boolean
}
export interface Vent {
  progress: number // 0..1
  broken: boolean
}
export interface FightState {
  phase: Phase
  phaseMs: number
  elapsedMs: number
  timerRunning: boolean
  introSeen: boolean
  bossHp: number
  round: 1 | 2
  hearts: number
  invulnMs: number
  deaths: number
  deathsInPhase: number
  assist: boolean
  checkpoint: CheckpointId
  pylons: Pylon[]
  shieldDownMs: number
  drainUsed: boolean
  drainInMs: number | null
  lastChargedIndex: number | null
  attackCooldownMs: number
  nextAttack: AttackKind
  ring: { radius: number } | null
  ringTelegraphMs: number | null
  wall: { radius: number; delayMs: number } | null // energy wall behind the shockwave
  wallGapDeg: number | null // gap direction (0 = -z, 90 = +x), set at the telegraph, cleared when the wall is gone
  wallSide: number // +1/-1: which side of the player the next gap goes
  slam: { at: Vec3; remainingMs: number } | null
  rain: { at: Vec3; remainingMs: number }[] // debris still falling (empty = none)
  pylonLayout: number // index into PYLON_LAYOUTS; advances every time the shield comes back
  floorLiveInMs: number // phase 2: the floor is not live yet while > 0
  coreCycleMs: number // final: open for CORE_OPEN_MS, then sealed for CORE_SHUT_MS
  smash: { at: Vec3; remainingMs: number } | null // final: the hand coming down where the player stood
  smashCooldownMs: number
  lastY: number // final: player height last frame
  steadyMs: number // final: how long the player's height has held (no jump or fall under way)
  rainCount: number // rains so far; turns the scatter pattern so it never repeats exactly
  vents: Vent[]
  steamOn: boolean
  fallPending: boolean // fell on the floor; waiting for the respawn teleport to land
  steamHit: boolean // this burst already cost a heart
  jetCycleMs: number
  jetHit: boolean[] // per forearm jet: this burst already cost a heart
  steamCycleMs: number
  armCycleMs: number
  armState: 'idle' | 'telegraph' | 'sweep'
  coreHits: number // Spark bolts landed on the open core (resets with the shield window)
  onBossMs: number // phase 1: time spent standing on the seated boss (shrug-off timer)
  platDownMs: number[] // overload: per ring platform, ms until it is back up (0 = up)
  lance: Lance | null // overload: the lance on the player's platform, counting down to the strike
  lance2: Lance | null // overload: the second lance (after the first relay), on another platform
  lanceCooldownMs: number
  relay: number | null // overload: platform index of the lit relay
  relayChargeMs: number
  relaysFired: number
  ringLevel: number // overload: index into RINGS; the ring new platforms rise on (one step per fired relay)
  platLevel: number[] // overload: per platform, the ring it stands on (a platform keeps its ring until it is struck)
  detonateMs: number | null // overload: countdown from the third relay to the detonation
}
export type HitCause =
  'ring' | 'wall' | 'smash' | 'slam' | 'rain' | 'steam' | 'jet' | 'slap' | 'arm' | 'floor' | 'lance'
export interface FrameInput {
  playerPos: Vec3
  inArena: boolean
  holdingE: boolean
  clickedChestCore: boolean
  clickedHeadCore: boolean
  playAgain: boolean
}
export type FightEvent =
  | { type: 'IntroStarted' }
  | { type: 'FightStarted' }
  | { type: 'PylonCharged'; index: number }
  | { type: 'PylonDrained'; index: number }
  | { type: 'DrainTelegraph'; index: number }
  | { type: 'ShieldBroken' }
  | { type: 'ShieldRestored' }
  | { type: 'Shielded' }
  | { type: 'BossHit'; hp: number }
  | { type: 'AttackTelegraph'; attack: AttackKind; at: Vec3 }
  | { type: 'AttackFired'; attack: AttackKind; at: Vec3 }
  | { type: 'AttackCancelled' }
  | { type: 'CoreSealed' }
  | { type: 'FloorLive' }
  | { type: 'CoreOpened' }
  | { type: 'CoreDeflected' }
  | { type: 'PylonsMoved'; from: number; to: number }
  | { type: 'PlayerHit'; hearts: number; cause: HitCause }
  | { type: 'CoreHit'; core: 'chest' | 'head'; hits: number; of: number }
  | { type: 'ShrugTelegraph' }
  | { type: 'ShruggedOff' }
  | { type: 'PlayerDied' }
  | { type: 'Respawn'; checkpoint: CheckpointId; at: Vec3 }
  | { type: 'TransformStarted' }
  | { type: 'TransformEnded' }
  | { type: 'VentBroken'; index: number }
  | { type: 'SteamTelegraph' }
  | { type: 'JetTelegraph'; index: number }
  | { type: 'JetOn'; index: number }
  | { type: 'JetOff'; index: number }
  | { type: 'SlapTelegraph'; at: Vec3 }
  | { type: 'Slap'; at: Vec3 }
  | { type: 'SteamOn' }
  | { type: 'SteamOff' }
  | { type: 'ArmTelegraph' }
  | { type: 'ArmSweep' }
  | { type: 'CheckpointReached'; checkpoint: CheckpointId }
  | { type: 'FinalStarted' }
  | { type: 'OverloadStarted' }
  | { type: 'LanceTelegraph'; platform: number; second: boolean }
  | { type: 'LanceFired'; platform: number; second: boolean }
  | { type: 'PlatformDown'; platform: number }
  | { type: 'PlatformUp'; platform: number }
  | { type: 'RelayLit'; platform: number }
  | { type: 'RelayFired'; platform: number; n: number }
  | { type: 'CoreDetonated' }
  | { type: 'CollapseStarted' }
  | { type: 'Victory'; timeMs: number; deaths: number }
  | { type: 'Reset' }
export interface StepResult {
  state: FightState
  events: FightEvent[]
}
