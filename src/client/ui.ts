export const GAME_TONES = ['lime', 'coral', 'sky', 'violet', 'yellow', 'pink'] as const

export type GameTone = (typeof GAME_TONES)[number]

export function gameTone(index: number): GameTone {
  return GAME_TONES[index % GAME_TONES.length]!
}
