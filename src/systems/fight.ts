import {
  EasingFunction,
  engine,
  Entity,
  InputAction,
  inputSystem,
  PointerEventType,
  Transform,
  Tween
} from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { movePlayerTo } from '~system/RestrictedActions'
import type { FightEvent, FightState, Vec3 } from '../logic/types.ts'
import { bladeX, coreOpen, initialState, pickPylon, step } from '../logic/fight.ts'
import { inBox } from '../logic/hazards.ts'
import { aimAssisted } from '../logic/aim.ts'
import {
  ARENA_CENTER,
  ARENA_RADIUS_M,
  ARM_SWEEP_MS,
  ARM_TELEGRAPH_MS,
  CONTROLS_CARD_MS,
  PYLON_LAYOUTS,
  SHOULDER_ZONE,
  STEAM_ZONES,
  WALL_GAP_DEG,
  RAIN_DELAY_MS,
  RAIN_RADIUS_M,
  RING_TELEGRAPH_MS,
  SLAM_DELAY_MS,
  SLAM_RADIUS_M,
  SLAP_TELEGRAPH_MS,
  FINAL_CORE_HITS,
  SMASH_DELAY_MS,
  TRANSFORM_MS
} from '../logic/constants.ts'
import { ArenaRefs, buildArena, COLOR, crawlArcs, paint, placeConduit, setPylonPower, show } from '../scene/arena.ts'
import { BossRefs, buildBoss, poseBoss, setShield, sweepArm } from '../scene/boss.ts'
import {
  animateBoss,
  armRaise,
  armRest,
  armSlam,
  fallApart,
  flinch,
  floatHeadCore,
  setCoreSwell,
  resetBossAnim,
  armSlapKneel,
  ATTACK_ARM
} from '../scene/bossAnim.ts'
import {
  buildEffects,
  clearDebris,
  dropChunk,
  dustAt,
  EffectRefs,
  FALL_MS,
  impact,
  setJet,
  setRain,
  setRing,
  setSlam,
  setSlapMark,
  setArmWarn,
  setAura,
  setCoreDamage,
  crawlBolts,
  setChargeSparks,
  setVentGuide,
  setBlade,
  setVentSmoke,
  setGap,
  setSteam,
  setSteamWarn,
  setTarget,
  setWall
} from '../scene/effects.ts'
import { music, sfx, voice } from '../scene/audio.ts'
import {
  buildOverload,
  dropAllPlatforms,
  fireBeam,
  flashBlast,
  coreBurst,
  OverloadRefs,
  raisePlatforms,
  resetOverload,
  setLanceAim,
  setPlatform,
  setRelay,
  strikeLance
} from '../scene/overload.ts'
import { platformAt } from '../logic/fight.ts'
import { LANCE_TELEGRAPH_MS, PLATFORM_POS, platformPos, RELAY_CHARGE_MS, RINGS } from '../logic/constants.ts'
import { LINES, type LineId } from '../logic/lines.ts'
import { chargePrompt, hitLabel } from '../logic/hud.ts'
import { CORE_HITS } from '../logic/constants.ts'
import {
  buildGauntlet,
  FIRE_COOLDOWN_MS,
  fireBolt,
  GauntletRefs,
  makeShootable,
  missPoint,
  muzzle,
  updateDrone
} from '../scene/gauntlet.ts'

let state: FightState = initialState()
let arena: ArenaRefs
let boss: BossRefs
let fx: EffectRefs
let ov: OverloadRefs
let chestDead = false // the chest core blew at the transform: it smokes and sparks from then on
let headDead = false // the head core blew at the detonation
let boltsAtMs = 0
let firedFrom: number[] = [] // overload: platforms whose relays already fired (re-fired at the climax)
const coreAt = (): Vec3 => Transform.get(boss.headCore).position
const pp = (i: number): Vec3 => platformPos(i, state.platLevel[i]) // where platform i stands now (its own ring)
const clicks = { chest: false, head: false, playAgain: false }
let nowMs = 0
let lastTeleportMs = -1e9
let flashText = ''
let flashUntilMs = 0
let slamKey = ''
let steamKey = ''
let controlsDone = false
let inArena = false
let bannerText = ''
let bannerUntilMs = 0
let hitUntilMs = 0
let hitText = ''
let gauntlet: GauntletRefs
let lastShotMs = -1e9
let subtitle = ''
let subtitleUntilMs = 0
let shieldLineDone = false
let hitLines = 0
let deathLines = 0
// Scene-side timers for multi-step boss animations; cleared on transform and reset.
let timers: { at: number; fn: () => void }[] = []
function later(ms: number, fn: () => void): void {
  timers.push({ at: nowMs + ms, fn })
}
const SLAM_LEAD_MS = 250 // the fist comes down in the last 250 ms of the telegraph
// Bumped when the player leaves the arena mid-attack: queued attack visuals from before then are skipped.
let attackGen = 0
function laterAttack(ms: number, fn: () => void): void {
  const gen = attackGen
  later(ms, () => gen === attackGen && state.phase === 'p1' && fn())
}
const chunkAt = new Map<string, Entity>() // landing spot -> the scrap chunk falling on it
const spotKey = (p: Vec3) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`
let rainKey = ''
const pylonKey: string[] = []
let arcsAtMs = 0
const arcsOn: boolean[] = []
let wallTips = 0
let deflectTipMs = -1e9
let beaconShown = false
// Where the attacking (left) fist meets the floor for the shockwave: in front of the titan's left shoulder.
const FIST_SPOT: Vec3 = { x: 29, y: 0, z: 16 }

export function getState(): FightState {
  return state
}

// Short message for the HUD (shielded click, respawn).
export function getFlash(): string {
  return nowMs < flashUntilMs ? flashText : ''
}

// F-01 controls card, once per session.
export function getControlsVisible(): boolean {
  return !controlsDone && nowMs < CONTROLS_CARD_MS
}

// One big call at a time (DESIGN_SYSTEM: never more than one banner); a newer one replaces it.
export function getBanner(): string {
  return nowMs < bannerUntilMs ? bannerText : ''
}

// Subtitle for the boss line playing now.
export function getSubtitle(): string {
  return nowMs < subtitleUntilMs ? subtitle : ''
}

function say(id: LineId): void {
  voice(id)
  subtitle = LINES[id].text
  subtitleUntilMs = nowMs + LINES[id].ms + 600
}

export function getInArena(): boolean {
  return inArena
}

// True for a moment after the player loses a heart (red edge flash + hearts flash).
export function getHitFlash(): boolean {
  return nowMs < hitUntilMs
}

// What hit the player, while the red flash is up.
export function getHitText(): string {
  return nowMs < hitUntilMs ? hitText : ''
}

// Danger warning under the reticle band (red), for telegraphs that concern where the player stands right now.
let warnText = ''
let warnUntilMs = 0
let playerAt: Vec3 = { x: 0, y: 0, z: 0 }
function warn(text: string, ms: number): void {
  warnText = text
  warnUntilMs = nowMs + ms
}
export function getWarn(): string {
  return nowMs < warnUntilMs ? warnText : ''
}

// Hit marker at the reticle for a moment after a bolt lands on a core.
let hitMarkUntilMs = 0
export function getHitMark(): boolean {
  return nowMs < hitMarkUntilMs
}

// The E prompt ('' = none): what holding E would do where the player stands.
let prompt = ''
let ringLit: number | null = null
export function getPrompt(): string {
  return prompt
}

// Bolts landed on the open core this window, or null when no core is open.
// The core that takes bolts right now: hits so far, how many it needs, and whether it is open (the head seals).
export function getCore(): { hits: number; of: number; open: boolean } | null {
  if (state.phase === 'p1' && state.shieldDownMs > 0) return { hits: state.coreHits, of: CORE_HITS, open: true }
  if (state.phase === 'final') return { hits: state.coreHits, of: FINAL_CORE_HITS, open: coreOpen(state) }
  return null
}

export function requestPlayAgain(): void {
  clicks.playAgain = true
}

export function initFight(): void {
  arena = buildArena()
  boss = buildBoss()
  fx = buildEffects()
  ov = buildOverload()
  gauntlet = buildGauntlet()
  makeShootable(boss.chestCore)
  makeShootable(boss.headCore)
  resetVisuals()
  engine.addSystem(fightSystem)
}

function fightSystem(dt: number): void {
  nowMs += dt * 1000
  const p = Transform.getOrNull(engine.PlayerEntity)?.position
  if (!p) return
  updateDrone(gauntlet, p, dt * 1000, nowMs)
  playerAt = { x: p.x, y: p.y, z: p.z }
  // Beacon over the hand while the player is still on the floor after the titan rises.
  const beaconOn = (state.phase === 'transform' || state.phase === 'p2') && p.y < 2.5
  if (beaconOn !== beaconShown) show(arena.beacon, beaconOn)
  beaconShown = beaconOn
  if (nowMs - arcsAtMs > 90) {
    arcsAtMs = nowMs
    state.pylons.forEach((y, i) => {
      const on = y.charged && state.phase === 'p1'
      if (on || arcsOn[i]) crawlArcs(arena.pylonArcs[i], on)
      arcsOn[i] = on
    })
  }
  prompt = chargePrompt(state, p, inArena)
  const lit =
    state.phase === 'p1' && state.shieldDownMs <= 0
      ? pickPylon(p, state.pylons, PYLON_LAYOUTS[state.pylonLayout])
      : null
  if (lit !== ringLit) {
    arena.pylonRings.forEach((r, i) => paint(r, COLOR.cyan, i === lit ? 2 : 0.5, i === lit ? 0.45 : 0.18))
    ringLit = lit
  }
  shoot(p)
  const prev = state
  const r = step(
    prev,
    {
      playerPos: { x: p.x, y: p.y, z: p.z },
      // shortcut: radius check instead of a TriggerArea; the arena is a disc, so this is exact enough.
      inArena: (inArena = Math.hypot(p.x - ARENA_CENTER.x, p.z - ARENA_CENTER.z) < ARENA_RADIUS_M + 0.5),
      holdingE: inputSystem.isPressed(InputAction.IA_PRIMARY),
      clickedChestCore: clicks.chest,
      clickedHeadCore: clicks.head,
      playAgain: clicks.playAgain
    },
    dt * 1000
  )
  clicks.chest = clicks.head = clicks.playAgain = false
  state = r.state
  applyEvents(r.events)
  sync(prev, state)
  const due = timers.filter((t) => t.at <= nowMs)
  timers = timers.filter((t) => t.at > nowMs)
  for (const t of due) t.fn()
  const ph = state.phase
  const mode =
    ph === 'idle' || ph === 'intro' || ph === 'p1'
      ? 'seated'
      : ph === 'p2' || ph === 'final' || ph === 'overload'
        ? 'kneel'
        : 'off'
  animateBoss(boss, mode, nowMs, dt * 1000, p)
  // Point at the core that takes damage right now: chest while the shield is down, head in the final.
  const core =
    ph === 'p1' && state.shieldDownMs > 0 ? boss.chestCore : ph === 'final' && coreOpen(state) ? boss.headCore : null
  // Chest: 5 m in front (the seated titan leans its head and chest plate out over the core). Head: just above it.
  const head = core === boss.headCore
  setTarget(fx, core ? Transform.get(core).position : null, head ? 2.4 : 1.8, head ? 0.5 : 5, nowMs)
  const auraOn = headDead || ph === 'final' || (ph === 'overload' && state.detonateMs === null)
  setAura(fx, auraOn ? coreAt() : null, headDead)
  const chestAt = chestDead ? Transform.get(boss.chestCore).position : null
  setCoreDamage(fx, chestAt)
  if (nowMs - boltsAtMs > 90) {
    boltsAtMs = nowMs
    crawlBolts(fx, 0, chestAt)
    crawlBolts(fx, 1, headDead ? coreAt() : null)
  }
}

// Arc gauntlet: one click = one bolt (cooldown FIRE_COOLDOWN_MS). A click that lands on a core counts as a core hit.
function shoot(p: Vector3): void {
  if (state.phase === 'victory' || state.phase === 'idle') return
  if (!inputSystem.isTriggered(InputAction.IA_POINTER, PointerEventType.PET_DOWN)) return
  if (nowMs - lastShotMs < FIRE_COOLDOWN_MS) return
  lastShotMs = nowMs
  const onCore = (core: typeof boss.chestCore) =>
    inputSystem.getInputCommand(InputAction.IA_POINTER, PointerEventType.PET_DOWN, core)?.hit?.position
  let chest = onCore(boss.chestCore)
  let head = chest ? undefined : onCore(boss.headCore)
  // Missed the collider: aim assist on the open core (the third-person camera cannot pitch up far enough).
  const open =
    state.phase === 'p1' && state.shieldDownMs > 0
      ? boss.chestCore
      : state.phase === 'final' && coreOpen(state)
        ? boss.headCore
        : null
  if (!chest && !head && open !== null) {
    const cam = Transform.get(engine.CameraEntity)
    const at = Transform.get(open).position
    if (aimAssisted(Vector3.rotate(Vector3.Forward(), cam.rotation), Vector3.subtract(at, cam.position))) {
      if (open === boss.chestCore) chest = at
      else head = at
    }
  }
  clicks.chest = !!chest
  clicks.head = !!head
  const to = chest ?? head
  fireBolt(gauntlet, muzzle(gauntlet), to ? Vector3.create(to.x, to.y, to.z) : missPoint(), !!to, later)
  sfx('laser')
}

function banner(text: string, ms = 2000): void {
  bannerText = text
  bannerUntilMs = nowMs + ms
}

function flash(text: string, ms = 1500): void {
  flashText = text
  flashUntilMs = nowMs + ms
}

function teleport(at: Vec3): void {
  // A fall emits Respawn every frame until the player lands at the checkpoint; teleport once.
  if (nowMs - lastTeleportMs < 500) return
  lastTeleportMs = nowMs
  void movePlayerTo({ newRelativePosition: Vector3.create(at.x, at.y, at.z), cameraTarget: Vector3.create(24, 12, 25) })
}

function applyEvents(events: FightEvent[]): void {
  const wasHit = events.some((e) => e.type === 'PlayerHit')
  for (const e of events) {
    switch (e.type) {
      case 'IntroStarted':
        paint(boss.headCore, COLOR.cyan, 3)
        controlsDone = true
        music(true)
        sfx('rumble')
        say('intro')
        break
      case 'PylonCharged':
        sfx('charge')
        break
      case 'ShieldBroken':
        sfx('shield_break')
        flinch(nowMs, true)
        if (!shieldLineDone) say('shield')
        shieldLineDone = true
        banner('SHIELD DOWN')
        break
      case 'Shielded':
        flash('Shielded. Charge all three pylons first')
        break
      case 'AttackTelegraph': {
        sfx('rumble')
        if (e.attack === 'smash') {
          // Last stand: the free hand rises over the player's spot, the red circle closes, then it comes down.
          setSlapMark(fx, e.at, SMASH_DELAY_MS)
          later(
            SMASH_DELAY_MS - FALL_MS,
            () => state.phase === 'final' && chunkAt.set(spotKey(e.at), dropChunk(fx, e.at, 2.8))
          )
          armSlapKneel(boss, e.at, 'raise', SMASH_DELAY_MS - SLAM_LEAD_MS)
          later(
            SMASH_DELAY_MS - SLAM_LEAD_MS,
            () => state.phase === 'final' && armSlapKneel(boss, e.at, 'hit', SLAM_LEAD_MS)
          )
          break
        }
        if (e.attack === 'ring' && wallTips++ < 2) flash('Jump the wave, then run to the cyan gap', 2500)
        // The circle sits under the avatar and the bottom HUD in third person, so say it in words too.
        if (e.attack === 'slam' || e.attack === 'rain')
          warn('Scrap falling on you. Get off the red circle', e.attack === 'slam' ? SLAM_DELAY_MS : RAIN_DELAY_MS)
        // Slam: the arm swings toward the circle and a big scrap block drops onto it from the sky.
        // Ring: the fist hits the floor in front and the shockwave goes out.
        // Rain: the fist pounds the floor and scrap rains down on every circle, one after another.
        const sides = ATTACK_ARM
        const total = e.attack === 'slam' ? SLAM_DELAY_MS : e.attack === 'ring' ? RING_TELEGRAPH_MS : RAIN_DELAY_MS
        const lead = total - SLAM_LEAD_MS
        const at = e.attack === 'slam' ? e.at : null
        armRaise(boss, sides, lead)
        laterAttack(lead, () => armSlam(boss, sides, at, SLAM_LEAD_MS))
        if (e.attack === 'slam')
          laterAttack(total - FALL_MS, () => chunkAt.set(spotKey(e.at), dropChunk(fx, e.at, 2.4)))
        if (e.attack === 'rain')
          for (const r of state.rain)
            laterAttack(r.remainingMs - FALL_MS, () => chunkAt.set(spotKey(r.at), dropChunk(fx, r.at, 1.6)))
        break
      }
      case 'AttackFired': {
        if (e.attack === 'smash') {
          setSlapMark(fx, null)
          impact(fx, e.at, 2.2, chunkAt.get(spotKey(e.at)), later)
          chunkAt.delete(spotKey(e.at))
          sfx('vent_break')
          later(500, () => state.phase === 'final' && sweepArm(boss, 'rest', 700))
          break
        }
        // Every landing shows on the floor: a flash on the circle (or in front of the boss for the ring).
        const at = e.attack === 'ring' ? FIST_SPOT : e.at
        const radius = e.attack === 'slam' ? SLAM_RADIUS_M : e.attack === 'rain' ? RAIN_RADIUS_M : 3
        impact(fx, at, radius, chunkAt.get(spotKey(at)), later)
        chunkAt.delete(spotKey(at))
        sfx('vent_break')
        if (e.attack !== 'rain' || state.rain.length === 0) laterAttack(500, () => armRest(boss, ATTACK_ARM, 700))
        break
      }
      case 'PylonsMoved': {
        // AUGUR pounds the floor, scrap crushes the old pylons and they sink; new ones rise in the next layout.
        const from = PYLON_LAYOUTS[e.from]
        const to = PYLON_LAYOUTS[e.to]
        sfx('rumble')
        flash('The pylons moved', 2500)
        armRaise(boss, ATTACK_ARM, 600)
        later(600, () => state.phase === 'p1' && armSlam(boss, ATTACK_ARM, null, SLAM_LEAD_MS))
        later(1300, () => state.phase === 'p1' && armRest(boss, ATTACK_ARM, 700))
        from.forEach((p, i) => {
          const root = arena.pylons[i]
          later(300 + i * 180, () => {
            const chunk = dropChunk(fx, p, 2.6)
            later(FALL_MS, () => {
              impact(fx, p, 2.5, chunk, later)
              sfx('vent_break')
              Tween.setMove(
                root,
                Vector3.create(p.x, 0, p.z),
                Vector3.create(p.x, -7, p.z),
                600,
                EasingFunction.EF_EASEINQUAD
              )
            })
          })
        })
        later(2200, () =>
          to.forEach((p, i) => {
            Tween.setMove(
              arena.pylons[i],
              Vector3.create(p.x, -7, p.z),
              Vector3.create(p.x, 0, p.z),
              900,
              EasingFunction.EF_EASEOUTQUAD
            )
            placeConduit(arena.conduits[i], p)
          })
        )
        break
      }
      case 'FloorLive':
        paint(arena.floor, COLOR.red, 0.6)
        sfx('shield_break')
        warn('The floor is live', 2000)
        break
      case 'CoreSealed':
        // Armour shutters over the head core: dark, no target marker, bolts glance off.
        paint(boss.headCore, COLOR.metal, 0.2)
        break
      case 'CoreOpened':
        paint(boss.headCore, COLOR.red, 8)
        sfx('charge')
        break
      case 'CoreDeflected':
        if (nowMs - deflectTipMs > 2500) flash('Sealed. Wait for it to open', 1400)
        deflectTipMs = nowMs
        break
      case 'AttackCancelled':
        // Player left the arena: drop the swing, the boss goes back to its seated idle.
        attackGen++
        chunkAt.clear()
        clearDebris(fx)
        armRest(boss, ATTACK_ARM, 900)
        break
      case 'VentBroken':
        sfx('vent_break')
        paint(boss.vents[e.index], COLOR.dark)
        setVentSmoke(fx, e.index, true)
        break
      case 'BossHit':
        sfx('boss_hit')
        flinch(nowMs, false)
        say(hitLines++ % 2 === 0 ? 'hit_1' : 'hit_2')
        break
      case 'PlayerHit':
        hitUntilMs = nowMs + 600
        hitText = hitLabel(e.cause)
        sfx('hit')
        break
      case 'CoreHit': {
        sfx('arc_hit')
        hitMarkUntilMs = nowMs + 160
        // The struck core blinks white, then back to its live colour.
        const c = e.core === 'chest' ? boss.chestCore : boss.headCore
        paint(c, COLOR.white, 2)
        later(90, () => {
          if (state.phase === 'p1' && state.shieldDownMs > 0) paint(boss.chestCore, COLOR.cyan, 5)
          else if (state.phase === 'final' && coreOpen(state)) paint(boss.headCore, COLOR.red, 8)
        })
        if (e.core === 'chest') flinch(nowMs, false)
        break
      }
      case 'ShrugTelegraph':
        flash('It feels you. Get off', 1200)
        sfx('rumble')
        break
      case 'ShruggedOff':
        flinch(nowMs, true)
        flash('Shrugged off')
        break
      case 'PlayerDied':
        say((['death_1', 'death_2', 'death_3'] as const)[deathLines++ % 3])
        break
      case 'Respawn':
        teleport(e.at)
        if (wasHit) flash('Back at the checkpoint')
        break
      case 'TransformStarted':
        timers = []
        poseBoss(boss, 'standing', TRANSFORM_MS)
        banner("IT'S GETTING UP", 3000)
        // The floor only warns now (dim red); it goes live on FloorLive. The beacon shows where to run.
        paint(arena.floor, COLOR.red, 0.15)
        show(arena.safeRing, true)
        paint(boss.headCore, COLOR.red, 2)
        sfx('transform')
        say('rise')
        // The chest core is spent (owner 2026-11-30): it blows, goes dark and keeps smoking and sparking.
        {
          const c = Transform.get(boss.chestCore).position
          flashBlast(ov, c, later)
          dustAt(fx, c, later)
          sfx('explosion')
          paint(boss.chestCore, '#3A0A04', 0.6)
          show(boss.chestCap, true)
          chestDead = true
        }
        break
      case 'JetTelegraph':
        setJet(fx, e.index, 'warn')
        sfx('steam_warn')
        break
      case 'JetOn':
        setJet(fx, e.index, 'on')
        sfx('steam')
        break
      case 'JetOff':
        setJet(fx, e.index, 'off')
        break
      case 'SlapTelegraph':
        // Hand rises over the ramp, red circle marks the spot, then it comes down at the Slap event.
        setSlapMark(fx, e.at, SLAP_TELEGRAPH_MS)
        sfx('rumble')
        armSlapKneel(boss, e.at, 'raise', SLAP_TELEGRAPH_MS - SLAM_LEAD_MS)
        later(
          SLAP_TELEGRAPH_MS - SLAM_LEAD_MS,
          () => state.phase === 'p2' && armSlapKneel(boss, e.at, 'hit', SLAM_LEAD_MS)
        )
        break
      case 'Slap':
        setSlapMark(fx, null)
        impact(fx, e.at, 2.2, undefined, later)
        sfx('arm_sweep')
        later(600, () => state.phase === 'p2' && sweepArm(boss, 'rest', 700))
        break
      case 'SteamTelegraph':
        sfx('steam_warn')
        // Vents flash white just before the burst; their plates turn red on the deck.
        setSteamWarn(
          fx,
          state.vents.map((v) => !v.broken)
        )
        if (STEAM_ZONES.some((z, i) => !state.vents[i].broken && inBox(playerAt, z)))
          warn('Steam. Step off the vent', 1200)
        state.vents.forEach((v, i) => !v.broken && paint(boss.vents[i], COLOR.white, 4))
        break
      case 'SteamOn':
        setSteamWarn(fx, [false, false])
        state.vents.forEach((v, i) => !v.broken && paint(boss.vents[i], COLOR.red, 3))
        sfx('steam')
        break
      case 'SteamOff':
        state.vents.forEach((v, i) => !v.broken && paint(boss.vents[i], COLOR.red, 1))
        break
      case 'CheckpointReached':
        flash('Checkpoint: shoulder')
        say('shoulder')
        break
      case 'ArmTelegraph':
        setArmWarn(fx, true)
        if (inBox(playerAt, SHOULDER_ZONE)) warn('Arm sweep. Get to the cyan spot', ARM_TELEGRAPH_MS)
        sfx('rumble')
        sweepArm(boss, 'raise', ARM_TELEGRAPH_MS)
        break
      case 'ArmSweep':
        sfx('arm_sweep')
        sweepArm(boss, 'sweep', ARM_SWEEP_MS)
        break
      case 'FinalStarted':
        setSlapMark(fx, null)
        setArmWarn(fx, false)
        setSteamWarn(fx, [false, false])
        fx.jets.forEach((_, i) => setJet(fx, i, 'off'))
        paint(boss.headCore, COLOR.red, 8)
        floatHeadCore(nowMs)
        show(boss.socketCap, true)
        say('final')
        break
      case 'OverloadStarted':
        // The core breaks free for good: platforms rise around it and it starts lancing them.
        setSlapMark(fx, null)
        clearDebris(fx)
        chunkAt.clear()
        firedFrom = []
        paint(boss.headCore, COLOR.red, 8)
        banner('CORE BREACH', 3000)
        flinch(nowMs, true)
        // The back deck blows where the vents were, then the ring rises out of the floor.
        flashBlast(ov, { x: 24, y: 18, z: 28.5 }, later)
        dustAt(fx, { x: 24, y: 17.5, z: 28.5 }, later)
        sfx('explosion')
        later(1200, () => {
          raisePlatforms(ov, later, RINGS[0].n)
          sfx('shield_break')
        })
        PLATFORM_POS.slice(0, RINGS[0].n).forEach((p, i) => later(1200 + i * 70 + 900, () => dustAt(fx, p, later)))
        break
      case 'RelayLit':
        setRelay(ov, e.platform, 0, pp(e.platform))
        sfx('charge')
        if (state.relaysFired === 0) flash('Stand on the glowing relay to charge it', 3000)
        break
      case 'LanceTelegraph':
        setLanceAim(ov, e.second ? 1 : 0, coreAt(), pp(e.platform), LANCE_TELEGRAPH_MS)
        if (platformAt(playerAt, state.platDownMs, state.platLevel) === e.platform) warn('Move. It is locked on your platform', 1200)
        break
      case 'LanceFired':
        strikeLance(ov, e.second ? 1 : 0, coreAt(), pp(e.platform), later)
        impact(fx, pp(e.platform), 2.5, undefined, later)
        sfx('vent_break')
        break
      case 'PlatformDown':
        setPlatform(ov, e.platform, false)
        break
      case 'PlatformUp':
        setPlatform(ov, e.platform, true, pp(e.platform), RINGS[state.platLevel[e.platform]].size / RINGS[0].size)
        break
      case 'RelayFired': {
        firedFrom.push(e.platform)
        fireBeam(ov, e.n - 1, pp(e.platform), coreAt(), e.n === 3 ? 1400 : 700, later)
        flinch(nowMs, true)
        coreBurst(ov, coreAt(), later)
        sfx('beam_fire')
        if (e.n < 3) {
          // The core cracks hotter with each beam: orange, then white-hot, a little bigger each time.
          paint(boss.headCore, e.n === 1 ? '#FF8A2A' : COLOR.white, e.n === 1 ? 10 : 12)
          setCoreSwell(1 + 0.25 * e.n)
          say(e.n === 1 ? 'hit_1' : 'hit_2')
          // The core answers by blowing the ring away; a smaller one rises (logic: reshape).
          later(250, () => sfx('explosion'))
          banner('THE RING SHATTERS', 1800)
          break
        }
        // Climax: the two earlier relays fire again, three beams converge, the core swells white and goes critical.
        firedFrom.slice(0, 2).forEach((p, k) => fireBeam(ov, k, pp(p), coreAt(), 1400, later))
        paint(boss.headCore, COLOR.white, 16)
        setCoreSwell(2.2)
        setRelay(ov, null, 0)
        ;[0, 1].forEach((k) => setLanceAim(ov, k, null, PLATFORM_POS[0], 0)) // the logic cancelled any aimed lance
        sfx('rumble')
        banner('OVERLOAD', 1200)
        break
      }
      case 'CoreDetonated':
        flashBlast(ov, coreAt(), later)
        // The head core dies too: dark, smoking and sparking, and it falls with the body in the collapse.
        paint(boss.headCore, '#3A0A04', 0.6)
        headDead = true
        setCoreSwell(1)
        dropAllPlatforms(ov)
        sfx('explosion')
        banner('CORE DESTROYED', 3000)
        break
      case 'CollapseStarted':
        // The last bolt can land mid-smash: no AttackFired follows, so clear its red circle and falling scrap here.
        setSlapMark(fx, null)
        clearDebris(fx)
        chunkAt.clear()
        fx.steam.forEach((_, i) => setVentSmoke(fx, i, false)) // the body falls apart; smoke would hang in the air
        say('defeat')
        fallApart(boss)
        sfx('rumble')
        break
      case 'Victory':
        music(false)
        sfx('victory')
        break
      case 'Reset':
        timers = []
        resetBossAnim()
        music(false)
        shieldLineDone = false
        resetVisuals()
        break
    }
  }
}

// Visuals derived from state; each one writes only when its value changes.
function sync(prev: FightState, s: FightState): void {
  setRing(fx, s.ring ? s.ring.radius : s.ringTelegraphMs !== null ? 1.5 : null)
  setBlade(fx, bladeX(s))
  setWall(fx, s.wall && s.wall.delayMs <= 0 ? s.wall.radius : null, s.wallGapDeg ?? 0, WALL_GAP_DEG[s.round])
  setGap(fx, s.wallGapDeg, WALL_GAP_DEG[s.round])
  const sk = s.slam ? `${s.slam.at.x},${s.slam.at.z}` : ''
  if (sk !== slamKey) setSlam(fx, s.slam ? s.slam.at : null)
  slamKey = sk
  const rk = s.rain.map((r) => spotKey(r.at)).join(';')
  if (rk !== rainKey)
    setRain(
      fx,
      s.rain.map((r) => r.at)
    )
  rainKey = rk
  // Relay charging: sparks off the relay and the rising charge-up sound when the charge starts.
  const charging = s.phase === 'overload' && s.relay !== null && s.relayChargeMs > 0
  setChargeSparks(fx, charging && s.relay !== null ? pp(s.relay) : null, s.relayChargeMs / RELAY_CHARGE_MS)
  if (charging && prev.relayChargeMs === 0) sfx('charge_up')
  setVentGuide(fx, s.vents.map((v) => s.phase === 'p2' && s.floorLiveInMs <= 0 && !v.broken))
  const steam = s.vents.map((v) => s.phase === 'p2' && s.steamOn && !v.broken)
  if (steam.join() !== steamKey) setSteam(fx, steam)
  steamKey = steam.join()
  // Relay charge ring closes in 10 steps (written only on a change).
  if (
    s.relay !== null &&
    (s.relay !== prev.relay ||
      Math.ceil((s.relayChargeMs / RELAY_CHARGE_MS) * 10) !== Math.ceil((prev.relayChargeMs / RELAY_CHARGE_MS) * 10))
  )
    setRelay(ov, s.relay, s.relayChargeMs / RELAY_CHARGE_MS, pp(s.relay))
  if (prev.armState === 'sweep' && s.armState !== 'sweep') {
    sweepArm(boss, 'rest', 800)
    setArmWarn(fx, false)
  }
  const shieldUp = (p: FightState) =>
    (p.phase === 'idle' || p.phase === 'intro' || p.phase === 'p1') && p.shieldDownMs <= 0
  if (shieldUp(prev) !== shieldUp(s)) {
    setShield(boss, shieldUp(s))
    if (s.phase === 'p1') paint(boss.chestCore, COLOR.cyan, shieldUp(s) ? 1 : 5)
  }
  s.pylons.forEach((y, i) => {
    // Charge in 5 steps so the node material is not rewritten every frame.
    const k = y.charged ? 'on' : String(Math.ceil(y.charge * 5))
    if (k !== pylonKey[i]) setPylonPower(arena.pylonModels[i], Math.ceil(y.charge * 5) / 5, y.charged)
    pylonKey[i] = k
    if (y.charged !== prev.pylons[i].charged) {
      paint(arena.pylonCaps[i], y.charged ? COLOR.power : COLOR.white, y.charged ? 1 : 0)
      paint(arena.conduits[i], y.charged ? COLOR.power : COLOR.cyan, y.charged ? 1 : 0.4)
    }
  })
}

function resetVisuals(): void {
  setSlapMark(fx, null)
  fx.jets.forEach((_, i) => setJet(fx, i, 'off'))
  poseBoss(boss, 'seated', 0)
  paint(arena.floor, COLOR.floor)
  show(arena.safeRing, false)
  arena.pylonCaps.forEach((c) => paint(c, COLOR.white))
  PYLON_LAYOUTS[0].forEach((p, i) => {
    if (Tween.has(arena.pylons[i])) Tween.deleteFrom(arena.pylons[i])
    Transform.getMutable(arena.pylons[i]).position = Vector3.create(p.x, 0, p.z)
    placeConduit(arena.conduits[i], p)
  })
  arena.conduits.forEach((c) => paint(c, COLOR.cyan, 0.4))
  paint(boss.chestCore, COLOR.cyan, 1)
  paint(boss.headCore, COLOR.dark)
  show(boss.headCore, true)
  show(boss.socketCap, false)
  show(boss.chestCap, false)
  resetOverload(ov)
  chestDead = false
  headDead = false
  setCoreDamage(fx, null)
  crawlBolts(fx, 0, null)
  crawlBolts(fx, 1, null)
  setAura(fx, null, false)
  setChargeSparks(fx, null, 0)
  firedFrom = []
  boss.vents.forEach((v) => paint(v, COLOR.red, 1))
  setShield(boss, true)
  setRing(fx, null)
  setSlam(fx, null)
  fx.steam.forEach((_, i) => setVentSmoke(fx, i, false))
  setSteam(fx, [false, false])
  setAura(fx, null)
  setWall(fx, null, 0, 0)
  setBlade(fx, null)
  setArmWarn(fx, false)
  setSteamWarn(fx, [false, false])
  setGap(fx, null, 0)
  clearDebris(fx)
  chunkAt.clear()
  slamKey = ''
  rainKey = ''
  steamKey = ''
}
