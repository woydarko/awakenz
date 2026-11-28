import ReactEcs, { Button, Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import type { FightState } from './logic/types.ts'
import { BOSS_MAX_HP, MAX_HEARTS } from './logic/constants.ts'
import { BOSS_NAME, BOSS_TITLE, objectiveText, phaseLabel } from './logic/hud.ts'
import {
  getBanner,
  getControlsVisible,
  getCore,
  getFlash,
  getHitFlash,
  getHitText,
  getInArena,
  getPrompt,
  getWarn,
  getState,
  getSubtitle,
  requestPlayAgain
} from './systems/fight.ts'
import { C, EDGE, RADIUS, SPACE, TYPE } from './ui/tokens.ts'

// Full HUD per docs/DESIGN_SYSTEM.md (components, screen states, wireframes W1-W4). Top-left stays empty
// (explorer minimap/chat); the root has no mouse handlers; only Play Again is interactive.

const phase2 = (s: FightState) =>
  s.phase === 'transform' || s.phase === 'p2' || s.phase === 'final' || s.phase === 'collapse'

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

function Text(props: { value: string; size: number; color?: Color4; width?: number | '100%' }) {
  return (
    <Label
      value={props.value}
      fontSize={props.size}
      color={props.color ?? C.text}
      textAlign="middle-center"
      uiTransform={{ width: props.width ?? '100%', height: props.size * 1.2 }}
    />
  )
}

function BossBar(props: { s: FightState }) {
  const fill = phase2(props.s) ? C.danger : C.primary
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: 40 } }}>
      <Text value={`${BOSS_NAME}  ·  ${phaseLabel(props.s.phase)}`} size={TYPE.h3} color={fill} width={960} />
      <UiEntity uiTransform={{ width: 960, height: 28, flexDirection: 'row', margin: { top: SPACE } }}>
        {Array.from({ length: BOSS_MAX_HP }, (_, i) => (
          <UiEntity
            key={i}
            uiTransform={{ flexGrow: 1, height: 28, margin: { left: i === 0 ? 0 : 4 }, borderRadius: 4 }}
            uiBackground={{ color: i < props.s.bossHp ? fill : C.empty }}
          />
        ))}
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

function Timer(props: { ms: number }) {
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { top: 40, right: EDGE }, width: 120, borderRadius: RADIUS }}
      uiBackground={{ color: C.surface }}
    >
      <Text value={clock(props.ms)} size={TYPE.small} />
    </UiEntity>
  )
}

function Hearts(props: { hearts: number; flash: boolean }) {
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { bottom: EDGE } }}>
      {Array.from({ length: MAX_HEARTS }, (_, i) => {
        // The heart just lost (index == hearts) flashes for 300 ms.
        const color = i < props.hearts ? C.danger : props.flash && i === props.hearts ? C.text : C.empty
        return (
          <UiEntity
            key={i}
            uiTransform={{ width: 48, height: 48, margin: { left: SPACE, right: SPACE }, borderRadius: 24 }}
            uiBackground={{ color }}
          />
        )
      })}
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

// Bolts landed on the open core.
function CoreBar(props: { hits: number; of: number }) {
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: SPACE } }}>
      <Text value={`CORE  ${props.hits}/${props.of}`} size={TYPE.small} color={C.primary} width={320} />
      <UiEntity uiTransform={{ width: 320, height: 12, flexDirection: 'row' }}>
        {Array.from({ length: props.of }, (_, i) => (
          <UiEntity
            key={i}
            uiTransform={{ flexGrow: 1, height: 12, margin: { left: i === 0 ? 0 : 3 }, borderRadius: 3 }}
            uiBackground={{ color: i < props.hits ? C.primary : C.empty }}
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
      <UiEntity
        uiTransform={{ width: 56, height: 56, borderRadius: 6, justifyContent: 'center', alignItems: 'center' }}
        uiBackground={{ color: C.text }}
      >
        <Text value={key} size={TYPE.h3} color={C.dark} />
      </UiEntity>
      <UiEntity uiTransform={{ margin: { left: 2 * SPACE } }}>
        <Text value={props.label.replace(` ${key} `, ' ')} size={TYPE.body} width={420} />
      </UiEntity>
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

function Card(props: { width: number; children?: ReactEcs.JSX.Element[] | ReactEcs.JSX.Element }) {
  return (
    <UiEntity
      uiTransform={{
        width: props.width,
        alignSelf: 'center',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 3 * SPACE,
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      {props.children}
    </UiEntity>
  )
}

function NameCard() {
  return (
    <Card width={720}>
      <Text value={BOSS_NAME} size={TYPE.h1} color={C.primary} />
      <Text value={BOSS_TITLE} size={TYPE.h3} />
    </Card>
  )
}

function ControlsCard() {
  return (
    <Card width={720}>
      <Text value="WASD move  ·  Shift run  ·  Space jump" size={TYPE.body} />
      <Text value="Hold E to charge  ·  Click: Spark fires at the reticle" size={TYPE.body} />
    </Card>
  )
}

function VictoryPanel(props: { s: FightState }) {
  return (
    <UiEntity
      uiTransform={{
        width: 720,
        height: 420,
        alignSelf: 'center',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: RADIUS
      }}
      uiBackground={{ color: C.surface }}
    >
      <Text value={`${BOSS_NAME} IS DOWN`} size={TYPE.h1} color={C.success} />
      <Text value={`Time ${clock(props.s.elapsedMs)}  ·  Deaths ${props.s.deaths}`} size={TYPE.h3} />
      <Button
        value="Fight again"
        fontSize={TYPE.body}
        color={C.dark}
        uiTransform={{ width: 320, height: 72, margin: { top: 4 * SPACE }, borderRadius: RADIUS }}
        uiBackground={{ color: C.primary }}
        onMouseDown={requestPlayAgain}
      />
    </UiEntity>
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
      {showBar ? <BossBar s={s} /> : <UiEntity uiTransform={{ height: 40 }} />}
      <Objective value={objectiveText(s, getInArena())} />
      {core !== null && <CoreBar hits={core.hits} of={core.of} />}
      <Timer ms={s.elapsedMs} />
      <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }}>
        {preFight && getControlsVisible() && <ControlsCard />}
        {s.phase === 'intro' && <NameCard />}
        {banner !== '' && <Text value={banner} size={TYPE.h2} color={phase2(s) ? C.danger : C.primary} />}
        {hitText !== '' && <Text value={hitText} size={TYPE.h3} color={C.danger} />}
        {getWarn() !== '' && <Text value={getWarn()} size={TYPE.h3} color={C.danger} />}
        {toast !== '' && <Text value={toast} size={TYPE.h3} />}
        {progress > 0 && <ChargeRing progress={progress} />}
        {s.phase === 'victory' && <VictoryPanel s={s} />}
      </UiEntity>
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
      {!preFight && s.phase !== 'victory' && <Hearts hearts={s.hearts} flash={getHitFlash()} />}
      {fighting && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: EDGE, right: EDGE } }}>
          <Text value="Hold E charge  ·  Click fire" size={TYPE.small} color={C.muted} width={320} />
        </UiEntity>
      )}
    </UiEntity>
  )
}
