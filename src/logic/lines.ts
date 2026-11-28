// Boss voice lines (files assets/audio/vo_<id>.ogg, ElevenLabs, see docs/assets.md). Text doubles as the HUD subtitle.
export const LINES = {
  intro: { text: 'You woke me. It was always coming.', ms: 3860 },
  shield: { text: 'You found the seam. So did the others.', ms: 3660 },
  hit_1: { text: 'Noted.', ms: 850 },
  hit_2: { text: 'It changes nothing.', ms: 1870 },
  rise: { text: 'Then climb. Everything climbs before it falls.', ms: 4200 },
  death_1: { text: 'Down again.', ms: 1500 },
  death_2: { text: 'The floor keeps everyone.', ms: 2290 },
  death_3: { text: 'Rest. I can wait.', ms: 2210 },
  shoulder: { text: 'Closer. As if closer matters.', ms: 3460 },
  final: { text: 'Go on. I counted to this.', ms: 2630 },
  defeat: { text: 'So the count ends. Well done.', ms: 3120 }
} as const
export type LineId = keyof typeof LINES
