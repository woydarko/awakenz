import { Color4 } from '@dcl/sdk/math'

// HUD tokens from docs/DESIGN_SYSTEM.md (UI tokens, sections 4-6). Virtual canvas 1920x1080.
const hex = (h: string, a = 1) =>
  Color4.create(
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255,
    a
  )

export const C = {
  surface: hex('#0B0F14', 0.8),
  text: hex('#F2F5F7'),
  muted: hex('#F2F5F7', 0.6),
  empty: hex('#F2F5F7', 0.2),
  primary: hex('#22D3EE'),
  danger: hex('#FF5A36'),
  success: hex('#7CF29A'),
  power: hex('#FFB300'), // matches the charged pylons: the open core and its bolt count
  dark: hex('#0B0F14')
}

export const TYPE = { name: 144, h1: 72, h2: 56, h3: 32, body: 28, small: 24 }

// Faces (owner 2026-11-28). Display: Cinzel, Roman inscription capitals for AUGUR, the omen-reader; only the boss
// name and the victory line use it. Body: Barlow Semi Condensed, an industrial gauge face that stays compact.
// `font` is the fallback (mobile always, desktop until the font bundle loads), so every box is sized for it.
export const FACE = {
  display: { font: 'serif' as const, fontSrc: 'assets/fonts/Cinzel-VF.ttf' },
  body: { font: 'sans-serif' as const, fontSrc: 'assets/fonts/BarlowSemiCondensed-Medium.ttf' },
  bold: { font: 'sans-serif' as const, fontSrc: 'assets/fonts/BarlowSemiCondensed-Bold.ttf' }
}
export const SPACE = 8
export const EDGE = 32 // margin from the screen edges
export const RADIUS = 8
export const VIRTUAL = { virtualWidth: 1920, virtualHeight: 1080 }
