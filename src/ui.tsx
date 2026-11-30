import ReactEcs, { Button, Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import type { FightState } from './logic/types.ts'
import { BOSS_MAX_HP, CORE_HITS, MAX_HEARTS, RELAY_COUNT, TRANSFORM_AT_HP } from './logic/constants.ts'
import { BOSS_NAME, BOSS_TITLE, objectiveText, phaseLabel } from './logic/hud.ts'
import {
  getBanner,
  getControlsVisible,
  getCore,
  getFlash,
  getHitFlash,
  getHitText,
  getHitMark,
  getInArena,
  getPrompt,
  getWarn,
  getState,
  getSubtitle,
  requestPlayAgain
} from './systems/fight.ts'
import { C, EDGE, FACE, RADIUS, SPACE, TYPE } from './ui/tokens.ts'

// Full HUD per docs/DESIGN_SYSTEM.md (components, screen states, wireframes W1-W4). Top-left stays empty
// (explorer minimap/chat); the root has no mouse handlers; only Play Again is interactive.

const phase2 = (s: FightState) =>
  s.phase === 'transform' || s.phase === 'p2' || s.phase === 'final' || s.phase === 'overload' || s.phase === 'collapse'

function clock(ms: number): string {
  const t = Math.floor(ms / 1000)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

// Progress of whatever the player is charging right now (pylon or vent), 0..1.
function charging(s: FightState): number {
  return Math.max(
    0,
    ...s.pylons.filter((y) => !y.charged).map((y) => y.charge),
    ...s.vents.filter((v) => !v.broken).map((v) => v.progress)
  )
}

type Face = keyof typeof FACE
function Text(props: {
  value: string
  size: number
  color?: Color4
  width?: number | '100%'
  face?: Face
  align?: 'middle-center' | 'middle-left' | 'middle-right'
}) {
  const f = FACE[props.face ?? 'body']
  return (
    <Label
      value={props.value}
      fontSize={props.size}
      font={f.font}
      fontSrc={f.fontSrc}
      textWrap="nowrap"
      color={props.color ?? C.text}
      textAlign={props.align ?? 'middle-center'}
      uiTransform={{ width: props.width ?? '100%', height: props.size * 1.25 }}
    />
  )
}

// A keyboard key, drawn as a light cap so it reads as "press this" at a glance.
function KeyCap(props: { k: string }) {
  const w = Math.max(48, 20 + props.k.length * 16)
  return (
    <UiEntity
      uiTransform={{
        width: w,
        height: 48,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
        margin: { right: SPACE }
      }}
      uiBackground={{ color: C.text }}
    >
      <Text value={props.k} size={TYPE.small} color={C.dark} face="bold" width={w} />
    </UiEntity>
  )
}

// Top centre: the boss (owner 2026-11-30: just the name and the health bar). Damage is "juiced" the way fighting and action games do it: the hit part flashes white,
// a white ghost of the lost health hangs on for a moment and then drains (delayed damage trail), and the hit segment
// shakes with a quick decaying jitter.
// Four red segments, left to right: overload, vents, chest core 2, chest core 1 (owner 2026-11-30: red only,
// drains from the right, the chest core counts twice). Each segment's fill is anchored left, so it empties rightward-in.
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
function segFill(s: FightState): number[] {
  const v = s.bossHp - (s.phase === 'p1' && s.shieldDownMs > 0 ? s.coreHits / CORE_HITS : 0)
  const overload =
    s.phase === 'overload'
      ? clamp01((RELAY_COUNT - s.relaysFired) / RELAY_COUNT)
      : s.phase === 'collapse' || s.phase === 'victory'
        ? 0
        : 1
  return [overload, clamp01(Math.min(s.bossHp, TRANSFORM_AT_HP) / TRANSFORM_AT_HP), clamp01(v - 2), clamp01(v - 3)]
}
const juice = [0, 1, 2, 3].map(() => ({ shown: 1, ghost: 1, holdUntil: 0, flashUntil: 0, shakeUntil: 0 }))
let juiceAt = 0
function stepJuice(fill: number[]): void {
  const now = Date.now()
  const dt = juiceAt === 0 ? 0 : now - juiceAt
  juiceAt = now
  fill.forEach((f, i) => {
    const j = juice[i]
    if (f < j.shown - 1e-6) {
      j.ghost = Math.max(j.ghost, j.shown)
      j.holdUntil = now + 450 // the lost chunk hangs on, then drains
      j.flashUntil = now + 130
      j.shakeUntil = now + 320
    }
    if (f > j.shown) j.ghost = f // Play Again refills
    j.shown = f
    if (now > j.holdUntil) j.ghost = Math.max(f, j.ghost - dt / 500)
  })
}

function BossCard(props: { s: FightState; core: { hits: number; of: number; open: boolean } | null }) {
  const W = 1000
  const fill = segFill(props.s)
  stepJuice(fill)
  const now = Date.now()
  return (
    <UiEntity
      uiTransform={{
        width: W,
        flexDirection: 'column',
        alignItems: 'center',
        margin: { top: 28 },
        padding: { left: 3 * SPACE, right: 3 * SPACE, top: SPACE, bottom: 2 * SPACE },
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      <Text value={BOSS_NAME} size={40} face="display" />
      <UiEntity uiTransform={{ width: '100%', height: 22, flexDirection: 'row', margin: { top: SPACE / 2 } }}>
        {juice.map((j, i) => {
          const shake = Math.max(0, j.shakeUntil - now) / 320
          const dx = shake > 0 ? (Math.random() * 2 - 1) * 7 * shake : 0
          const dy = shake > 0 ? (Math.random() * 2 - 1) * 4 * shake : 0
          return (
            <UiEntity
              key={i}
              uiTransform={{
                flexGrow: 1,
                height: 22,
                margin: { left: i === 0 ? 0 : 8 },
                borderRadius: 3,
                position: { left: dx, top: dy }
              }}
              uiBackground={{ color: C.empty }}
            >
              <UiEntity
                uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: `${j.ghost * 100}%`, height: '100%', borderRadius: 3 }}
                uiBackground={{ color: Color4.create(1, 1, 1, 0.85) }}
              />
              <UiEntity
                uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: `${j.shown * 100}%`, height: '100%', borderRadius: 3 }}
                uiBackground={{ color: now < j.flashUntil ? Color4.White() : C.danger }}
              />
            </UiEntity>
          )
        })}
      </UiEntity>
    </UiEntity>
  )
}

function Objective(props: { value: string }) {
  if (props.value === '') return null
  return (
    <UiEntity
      uiTransform={{ margin: { top: SPACE }, padding: { left: 2 * SPACE, right: 2 * SPACE }, borderRadius: RADIUS }}
      uiBackground={{ color: C.surface }}
    >
      <Text value={props.value} size={TYPE.body} width={720} />
    </UiEntity>
  )
}

// Bottom centre: the player. Hearts, then the run clock, on one panel.
function PlayerCard(props: { hearts: number; flash: boolean; ms: number }) {
  return (
    <UiEntity
      uiTransform={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        padding: { left: 2 * SPACE, right: 3 * SPACE, top: SPACE + 4, bottom: SPACE + 4 },
        margin: { bottom: EDGE },
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      {Array.from({ length: MAX_HEARTS }, (_, i) => {
        // The heart just lost (index == hearts) flashes white with the red edges.
        const color = i < props.hearts ? C.danger : props.flash && i === props.hearts ? C.text : C.empty
        return (
          <UiEntity
            key={i}
            uiTransform={{ width: 44, height: 44, margin: { left: SPACE / 2, right: SPACE / 2 } }}
            uiBackground={{ texture: { src: 'images/heart.png' }, textureMode: 'stretch', color }}
          />
        )
      })}
      <UiEntity
        uiTransform={{ width: 2, height: 40, margin: { left: 2 * SPACE, right: 2 * SPACE } }}
        uiBackground={{ color: C.empty }}
      />
      <Text value={clock(props.ms)} size={TYPE.h3} face="bold" width={96} />
    </UiEntity>
  )
}

// Red edges for a moment after a hit, so a hit is never silent.
function HitEdges() {
  const red = Color4.create(C.danger.r, C.danger.g, C.danger.b, 0.45)
  const edge = (
    pos: { top?: number; bottom?: number; left?: number; right?: number },
    w: number | '100%',
    h: number | '100%'
  ) => (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: pos, width: w, height: h }}
      uiBackground={{ color: red }}
    />
  )
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}>
      {edge({ top: 0, left: 0 }, '100%', 36)}
      {edge({ bottom: 0, left: 0 }, '100%', 36)}
      {edge({ top: 0, left: 0 }, 36, '100%')}
      {edge({ top: 0, right: 0 }, 36, '100%')}
    </UiEntity>
  )
}

// Four small ticks around the reticle: "that bolt landed".
function HitMark() {
  const tick = (dx: number, dy: number) => (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 540 + dy - 5, left: 960 + dx - 5 },
        width: 10,
        height: 10
      }}
      uiBackground={{ color: C.text }}
    />
  )
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}>
      {tick(-20, -20)}
      {tick(20, -20)}
      {tick(-20, 20)}
      {tick(20, 20)}
    </UiEntity>
  )
}

// Bolts landed on the open core (inside the boss card).
function CoreBar(props: { hits: number; of: number; open: boolean }) {
  const label = props.open ? `Core open  ${props.hits} / ${props.of}` : `Core sealed  ${props.hits} / ${props.of}`
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', margin: { top: SPACE } }}>
      <Text
        value={label}
        size={TYPE.small}
        color={props.open ? C.power : C.muted}
        face="bold"
        width={220}
        align="middle-left"
      />
      <UiEntity uiTransform={{ flexGrow: 1, height: 10, flexDirection: 'row' }}>
        {Array.from({ length: props.of }, (_, i) => (
          <UiEntity
            key={i}
            uiTransform={{ flexGrow: 1, height: 10, margin: { left: i === 0 ? 0 : 4 }, borderRadius: 2 }}
            uiBackground={{ color: i < props.hits ? C.power : C.empty }}
          />
        ))}
      </UiEntity>
    </UiEntity>
  )
}

// Key cap + action: the E prompt by a pylon or vent, above the hearts.
function KeyPrompt(props: { label: string }) {
  const key = props.label.split(' ')[1] // 'Hold E to ...' -> 'E'
  return (
    <UiEntity
      uiTransform={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        padding: { left: SPACE, right: 2 * SPACE, top: SPACE, bottom: SPACE },
        margin: { bottom: 2 * SPACE },
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      <KeyCap k={key} />
      <Text value={props.label.replace(` ${key} `, ' ')} size={TYPE.body} width={380} align="middle-left" />
    </UiEntity>
  )
}

// Fill rises from the bottom; turns success at 100%.
function ChargeRing(props: { progress: number }) {
  const pct = Math.round(props.progress * 100)
  return (
    <UiEntity
      uiTransform={{
        width: 120,
        height: 120,
        borderRadius: 60,
        alignSelf: 'center',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        overflow: 'hidden'
      }}
      uiBackground={{ color: C.surface }}
    >
      <UiEntity
        uiTransform={{ width: 120, height: Math.max(1, (120 * pct) / 100) }}
        uiBackground={{ color: pct >= 100 ? C.success : C.primary }}
      />
      <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 42, left: 0 }, width: 120 }}>
        <Text value={`${pct}%`} size={TYPE.h3} />
      </UiEntity>
    </UiEntity>
  )
}

// Every card: dark panel, a cyan top edge, an optional title.
function Card(props: { width: number; title?: string; children?: ReactEcs.JSX.Element[] | ReactEcs.JSX.Element }) {
  return (
    <UiEntity
      uiTransform={{
        width: props.width,
        alignSelf: 'center',
        flexDirection: 'column',
        alignItems: 'center',
        padding: { left: 3 * SPACE, right: 3 * SPACE, top: 3 * SPACE, bottom: 3 * SPACE },
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: props.width, height: 3 }}
        uiBackground={{ color: C.primary }}
      />
      {props.title !== undefined && <Text value={props.title} size={TYPE.h3} face="bold" color={C.primary} />}
      {props.children}
    </UiEntity>
  )
}

// Intro: the boss name in Cinzel over a cyan haze (the HUD's one glow), fading in over 600 ms, no box.
function NameCard(props: { ms: number }) {
  const a = Math.min(1, props.ms / 600)
  const fade = (c: Color4) => Color4.create(c.r, c.g, c.b, c.a * a)
  return (
    <UiEntity
      uiTransform={{ width: 1024, height: 320, alignSelf: 'center', flexDirection: 'column', justifyContent: 'center' }}
    >
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: 1024, height: 320 }}
        uiBackground={{
          texture: { src: 'images/augur_aura.png' },
          textureMode: 'stretch',
          color: Color4.create(1, 1, 1, a)
        }}
      />
      <Text value={BOSS_NAME} size={TYPE.name} color={fade(C.text)} face="display" />
      <Text value={BOSS_TITLE} size={TYPE.h3} color={fade(C.primary)} />
    </UiEntity>
  )
}

function ControlRow(props: { keys: string[]; label: string }) {
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', width: 560, margin: { top: SPACE } }}>
      <UiEntity uiTransform={{ width: 260, flexDirection: 'row', justifyContent: 'flex-end' }}>
        {props.keys.map((k) => (
          <UiEntity key={k}>
            <KeyCap k={k} />
          </UiEntity>
        ))}
      </UiEntity>
      <Text value={props.label} size={TYPE.body} width={300} align="middle-left" />
    </UiEntity>
  )
}

function ControlsCard() {
  return (
    <Card width={640} title="Controls">
      <ControlRow keys={['W', 'A', 'S', 'D']} label="Move" />
      <ControlRow keys={['Shift']} label="Run" />
      <ControlRow keys={['Space']} label="Jump" />
      <ControlRow keys={['E']} label="Hold to charge" />
      <ControlRow keys={['Click']} label="Spark fires at the reticle" />
    </Card>
  )
}

function Stat(props: { label: string; value: string }) {
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', width: 240 }}>
      <Text value={props.value} size={TYPE.h2} face="bold" width={240} />
      <Text value={props.label} size={TYPE.small} color={C.muted} width={240} />
    </UiEntity>
  )
}

function VictoryPanel(props: { s: FightState }) {
  return (
    <Card width={760}>
      <Text value={`${BOSS_NAME} IS DOWN`} size={TYPE.h1} color={C.success} face="display" />
      <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { top: 2 * SPACE } }}>
        <Stat label="Clear time" value={clock(props.s.elapsedMs)} />
        <Stat label="Deaths" value={String(props.s.deaths)} />
      </UiEntity>
      <Button
        value="Fight again"
        fontSize={TYPE.body}
        font={FACE.bold.font}
        fontSrc={FACE.bold.fontSrc}
        color={C.dark}
        uiTransform={{ width: 320, height: 72, margin: { top: 4 * SPACE }, borderRadius: RADIUS }}
        uiBackground={{ color: C.primary }}
        onMouseDown={requestPlayAgain}
      />
    </Card>
  )
}

export function Hud() {
  const s = getState()
  const banner = getBanner()
  const toast = getFlash()
  const progress = charging(s)
  const preFight = s.phase === 'idle'
  const showBar = !preFight && s.phase !== 'intro' && s.phase !== 'victory'
  const fighting = s.phase === 'p1' || s.phase === 'p2' || s.phase === 'final'
  const core = getCore()
  const hitText = getHitText()
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        positionType: 'absolute',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      {getHitFlash() && <HitEdges />}
      {getHitMark() && <HitMark />}
      {showBar ? <BossCard s={s} core={core} /> : <UiEntity uiTransform={{ height: 40 }} />}
      <Objective value={objectiveText(s, getInArena())} />
      {/* Messages sit in the band above the reticle so they never cover the aim point. */}
      <UiEntity
        uiTransform={{
          width: '100%',
          flexGrow: 1,
          flexDirection: 'column',
          justifyContent: 'flex-start',
          padding: { top: 3 * SPACE }
        }}
      >
        {preFight && getControlsVisible() && <ControlsCard />}
        {s.phase === 'intro' && <NameCard ms={s.phaseMs} />}
        {banner !== '' && <Text value={banner} size={TYPE.h2} color={phase2(s) ? C.danger : C.primary} face="bold" />}
        {hitText !== '' && <Text value={hitText} size={TYPE.h3} color={C.danger} face="bold" />}
        {getWarn() !== '' && <Text value={getWarn()} size={TYPE.h3} color={C.danger} face="bold" />}
        {toast !== '' && <Text value={toast} size={TYPE.h3} />}
        {s.phase === 'victory' && <VictoryPanel s={s} />}
      </UiEntity>
      {progress > 0 && <ChargeRing progress={progress} />}
      {getSubtitle() !== '' && (
        <UiEntity
          uiTransform={{
            margin: { bottom: 2 * SPACE },
            padding: { left: 2 * SPACE, right: 2 * SPACE },
            borderRadius: RADIUS
          }}
          uiBackground={{ color: C.surface }}
        >
          <Text value={getSubtitle()} size={TYPE.body} width={1100} />
        </UiEntity>
      )}
      {getPrompt() !== '' && <KeyPrompt label={getPrompt()} />}
      {!preFight && s.phase !== 'victory' && <PlayerCard hearts={s.hearts} flash={getHitFlash()} ms={s.elapsedMs} />}
      {fighting && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: EDGE, right: EDGE } }}>
          <Text value="E charge    Click fire" size={TYPE.small} color={C.muted} width={320} align="middle-right" />
        </UiEntity>
      )}
    </UiEntity>
  )
}
