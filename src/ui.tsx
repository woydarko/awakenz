import ReactEcs, { Button, Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import type { FightState } from './logic/types.ts'
import { BOSS_MAX_HP } from './logic/constants.ts'
import { phaseLabel } from './logic/hud.ts'
import { getControlsVisible, getFlash, getState, requestPlayAgain } from './systems/fight.ts'

// Tokens from docs/DESIGN_SYSTEM.md section 5. Minimal HUD for Task 8; Task 10 completes it.
const TEXT = Color4.create(0.949, 0.961, 0.969, 1)
const PRIMARY = Color4.create(0.133, 0.827, 0.933, 1)
const ACCENT = Color4.create(1, 0.353, 0.212, 1)
const SURFACE = Color4.create(0.043, 0.059, 0.078, 0.8)

function clock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function objective(s: FightState): string {
  const charged = s.pylons.filter((p) => p.charged).length
  const broken = s.vents.filter((v) => v.broken).length
  switch (s.phase) {
    case 'idle':
      return 'Enter the arena'
    case 'p1':
      return s.shieldDownMs > 0 ? 'Click the chest core!' : `Hold E at each pylon (${charged}/3)`
    case 'transform':
      return 'CLIMB!'
    case 'p2':
      return `Climb to the back. Hold E on a vent plate (${broken}/2)`
    case 'final':
      return 'STRIKE THE CORE'
    default:
      return ''
  }
}

function charge(s: FightState): number {
  const p = Math.max(
    ...s.pylons.filter((y) => !y.charged).map((y) => y.charge),
    ...s.vents.filter((v) => !v.broken).map((v) => v.progress),
    0
  )
  return Math.round(p * 100)
}

function Text(props: { value: string; size: number; color?: Color4; height?: number }) {
  return (
    <Label
      value={props.value}
      fontSize={props.size}
      color={props.color ?? TEXT}
      textAlign="middle-center"
      uiTransform={{ width: '100%', height: props.height ?? props.size * 1.4 }}
    />
  )
}

export function Hud() {
  const s = getState()
  const flash = getFlash()
  const pct = charge(s)
  const phaseColor = s.phase === 'p2' || s.phase === 'final' || s.phase === 'collapse' ? ACCENT : PRIMARY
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
      <UiEntity
        uiTransform={{ width: 640, margin: { top: 40 }, flexDirection: 'column' }}
        uiBackground={{ color: SURFACE }}
      >
        <Text value={`TITAN   HP ${s.bossHp}/${BOSS_MAX_HP}   ${phaseLabel(s.phase)}`} size={32} color={phaseColor} />
        <Text value={objective(s)} size={28} />
      </UiEntity>
      {getControlsVisible() && (
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: 200, left: 32 },
            width: 380,
            flexDirection: 'column',
            padding: 16
          }}
          uiBackground={{ color: SURFACE }}
        >
          <Text value="CONTROLS" size={28} color={PRIMARY} />
          <Text value="WASD  move" size={24} />
          <Text value="SHIFT  run" size={24} />
          <Text value="SPACE  jump" size={24} />
          <Text value="Hold E  charge" size={24} />
          <Text value="Click  strike the core" size={24} />
        </UiEntity>
      )}
      <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 40, right: 32 }, width: 160 }}>
        <Text value={clock(s.elapsedMs)} size={32} />
      </UiEntity>
      <UiEntity uiTransform={{ width: '100%', flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }}>
        {s.phase === 'intro' && <Text value="TITAN, the Sleeping Core" size={72} color={PRIMARY} />}
        {s.phase === 'transform' && <Text value="CLIMB!" size={64} color={ACCENT} />}
        {flash !== '' && <Text value={flash} size={32} />}
        {pct > 0 && <Text value={`CHARGING ${pct}%`} size={28} color={PRIMARY} />}
        {s.phase === 'victory' && (
          <UiEntity
            uiTransform={{
              width: 560,
              alignSelf: 'center',
              flexDirection: 'column',
              alignItems: 'center',
              padding: 24
            }}
            uiBackground={{ color: SURFACE }}
          >
            <Text value="VICTORY" size={72} color={PRIMARY} />
            <Text value={`Time ${clock(s.elapsedMs)}   Deaths ${s.deaths}`} size={32} />
            <Button
              value="Play Again"
              variant="primary"
              fontSize={28}
              uiTransform={{ width: 240, height: 64, margin: { top: 16 } }}
              onMouseDown={requestPlayAgain}
            />
          </UiEntity>
        )}
      </UiEntity>
      <UiEntity uiTransform={{ width: 320, margin: { bottom: 40 } }} uiBackground={{ color: SURFACE }}>
        <Text value={`HEARTS ${s.hearts}/3`} size={32} color={s.hearts === 1 ? ACCENT : TEXT} />
      </UiEntity>
    </UiEntity>
  )
}
