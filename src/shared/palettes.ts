/**
 * Colori del sito: palette pronte per la modalità chiara e scura.
 * La palette scelta dal pannello admin viene salvata in `data.json` come id.
 */

export type PaletteColors = {
  paper: string
  paperDeep: string
  cream: string
  ink: string
  ink2: string
  inkSoft: string
  muted: string
  line: string
  lime: string
  limeDeep: string
  coral: string
  sky: string
  violet: string
  yellow: string
  pink: string
  surface: string
  surface2: string
  surface3: string
  text: string
  textSoft: string
  textMuted: string
  darkLine: string
  darkLineStrong: string
  darkShadow: string
}

export type Palette = {
  id: string
  name: string
  note: string
  light: PaletteColors
  dark: PaletteColors
}

type LightInput = Pick<
  PaletteColors,
  | 'paper'
  | 'paperDeep'
  | 'cream'
  | 'ink'
  | 'ink2'
  | 'inkSoft'
  | 'muted'
  | 'line'
  | 'lime'
  | 'limeDeep'
  | 'coral'
  | 'sky'
  | 'violet'
  | 'yellow'
  | 'pink'
>

type DarkInput = Pick<
  PaletteColors,
  | 'paper'
  | 'paperDeep'
  | 'surface'
  | 'surface2'
  | 'surface3'
  | 'text'
  | 'textSoft'
  | 'textMuted'
  | 'darkLine'
  | 'darkLineStrong'
  | 'darkShadow'
  | 'ink'
> &
  Partial<
    Pick<
      PaletteColors,
      | 'cream'
      | 'lime'
      | 'limeDeep'
      | 'coral'
      | 'sky'
      | 'violet'
      | 'yellow'
      | 'pink'
    >
  >

function createPalette(
  id: string,
  name: string,
  note: string,
  light: LightInput,
  dark: DarkInput,
): Palette {
  return {
    id,
    name,
    note,
    light: {
      ...light,
      surface: light.paperDeep,
      surface2: light.paperDeep,
      surface3: light.paperDeep,
      text: light.ink,
      textSoft: light.inkSoft,
      textMuted: light.muted,
      darkLine: light.line,
      darkLineStrong: light.line,
      darkShadow: light.ink,
    },
    dark: {
      ...dark,
      ink2: light.ink2,
      inkSoft: light.inkSoft,
      muted: light.muted,
      line: light.line,
      cream: dark.cream ?? light.cream,
      lime: dark.lime ?? light.lime,
      limeDeep: dark.limeDeep ?? light.limeDeep,
      coral: dark.coral ?? light.coral,
      sky: dark.sky ?? light.sky,
      violet: dark.violet ?? light.violet,
      yellow: dark.yellow ?? light.yellow,
      pink: dark.pink ?? light.pink,
    },
  }
}

export const PALETTES: Palette[] = [
  createPalette(
    'classica',
    'Classica',
    'Crema e lime, i colori originali del torneo.',
    {
      paper: '#f5efe3',
      paperDeep: '#e9e1d2',
      cream: '#fffaf1',
      ink: '#17150f',
      ink2: '#29251d',
      inkSoft: '#4a4438',
      muted: '#746c5d',
      line: 'rgba(23, 21, 15, 0.16)',
      lime: '#d5fb4a',
      limeDeep: '#b9e32d',
      coral: '#ff7456',
      sky: '#66c8ff',
      violet: '#b29bff',
      yellow: '#ffd45c',
      pink: '#ffa3c2',
    },
    {
      paper: '#12110d',
      paperDeep: '#0b0a08',
      surface: '#1c1a14',
      surface2: '#25221b',
      surface3: '#2d2921',
      text: '#f4eee1',
      textSoft: '#c9c1b0',
      textMuted: '#9b9383',
      darkLine: 'rgba(244, 238, 225, 0.14)',
      darkLineStrong: 'rgba(244, 238, 225, 0.26)',
      darkShadow: '#060504',
      ink: '#17150f',
    },
  ),
  createPalette(
    'oceano',
    'Oceano',
    'Azzi profondi, menta e blu acqua.',
    {
      paper: '#eaf4f8',
      paperDeep: '#d6e8f0',
      cream: '#f7fcff',
      ink: '#0c2230',
      ink2: '#17384a',
      inkSoft: '#35586a',
      muted: '#557787',
      line: 'rgba(12, 34, 48, 0.16)',
      lime: '#5fe3c0',
      limeDeep: '#34c7a2',
      coral: '#ff8a5b',
      sky: '#4fb8ff',
      violet: '#7c9dff',
      yellow: '#ffd76a',
      pink: '#ff9ec4',
    },
    {
      paper: '#07161f',
      paperDeep: '#041017',
      surface: '#0e2431',
      surface2: '#143142',
      surface3: '#1b3e52',
      text: '#eaf6fb',
      textSoft: '#b5d2de',
      textMuted: '#82a5b5',
      darkLine: 'rgba(234, 246, 251, 0.14)',
      darkLineStrong: 'rgba(234, 246, 251, 0.28)',
      darkShadow: '#020a10',
      ink: '#06141c',
      lime: '#6ff0cc',
      limeDeep: '#45d4b0',
    },
  ),
  createPalette(
    'tramonto',
    'Tramonto',
    'Ambra, corallo e viola caldo.',
    {
      paper: '#fdf0e8',
      paperDeep: '#f7dfd1',
      cream: '#fff8f3',
      ink: '#2b1512',
      ink2: '#45211b',
      inkSoft: '#6b3a31',
      muted: '#8f5c51',
      line: 'rgba(43, 21, 18, 0.16)',
      lime: '#ffb347',
      limeDeep: '#f0962a',
      coral: '#ff5f6d',
      sky: '#8f7bff',
      violet: '#c77dff',
      yellow: '#ffe066',
      pink: '#ff9ab5',
    },
    {
      paper: '#1a0e0d',
      paperDeep: '#110807',
      surface: '#2a1714',
      surface2: '#38201b',
      surface3: '#452822',
      text: '#fff1e8',
      textSoft: '#e2c3b7',
      textMuted: '#b39387',
      darkLine: 'rgba(255, 241, 232, 0.14)',
      darkLineStrong: 'rgba(255, 241, 232, 0.28)',
      darkShadow: '#0b0504',
      ink: '#1f0c0a',
      lime: '#ffc15e',
      limeDeep: '#f5a53c',
    },
  ),
  createPalette(
    'foresta',
    'Foresta',
    'Verde bosco, oliva e luce naturale.',
    {
      paper: '#eef3e4',
      paperDeep: '#dde7cc',
      cream: '#f9fcf3',
      ink: '#14230f',
      ink2: '#22391a',
      inkSoft: '#3e5a33',
      muted: '#5f7a54',
      line: 'rgba(20, 35, 15, 0.16)',
      lime: '#b8ee5c',
      limeDeep: '#94d13a',
      coral: '#ff8a5c',
      sky: '#7fd1c1',
      violet: '#a9b8ff',
      yellow: '#ffd966',
      pink: '#f5a9c8',
    },
    {
      paper: '#0d150a',
      paperDeep: '#070d05',
      surface: '#162213',
      surface2: '#1e2e1a',
      surface3: '#273b21',
      text: '#eff6e6',
      textSoft: '#c5d5b7',
      textMuted: '#96ab8a',
      darkLine: 'rgba(239, 246, 230, 0.14)',
      darkLineStrong: 'rgba(239, 246, 230, 0.28)',
      darkShadow: '#040803',
      ink: '#101c0c',
    },
  ),
  createPalette(
    'neon',
    'Neon',
    'Lavanda, magenta e luci da sala giochi.',
    {
      paper: '#f2eefb',
      paperDeep: '#e4dcf5',
      cream: '#fbf9ff',
      ink: '#170f2e',
      ink2: '#2a1d4d',
      inkSoft: '#4a3675',
      muted: '#6f5b96',
      line: 'rgba(23, 15, 46, 0.16)',
      lime: '#d8ff3e',
      limeDeep: '#b6e617',
      coral: '#ff4f9a',
      sky: '#38d6ff',
      violet: '#a56bff',
      yellow: '#ffe14d',
      pink: '#ff8fd0',
    },
    {
      paper: '#0c0818',
      paperDeep: '#060410',
      surface: '#171029',
      surface2: '#211839',
      surface3: '#2c2049',
      text: '#f4efff',
      textSoft: '#cfc3ea',
      textMuted: '#a294c2',
      darkLine: 'rgba(244, 239, 255, 0.14)',
      darkLineStrong: 'rgba(244, 239, 255, 0.28)',
      darkShadow: '#040210',
      ink: '#120a24',
    },
  ),
  createPalette(
    'confetto',
    'Confetto',
    'Rosa, giallo e viola zucchero filato.',
    {
      paper: '#fdf0f6',
      paperDeep: '#f8dce8',
      cream: '#fff8fc',
      ink: '#2d1024',
      ink2: '#481a3b',
      inkSoft: '#6e3459',
      muted: '#91607f',
      line: 'rgba(45, 16, 36, 0.16)',
      lime: '#ffd166',
      limeDeep: '#f5b83d',
      coral: '#ff6fa5',
      sky: '#6fd6ff',
      violet: '#b78bff',
      yellow: '#ffe38f',
      pink: '#ffb3d1',
    },
    {
      paper: '#190c14',
      paperDeep: '#10070d',
      surface: '#27141f',
      surface2: '#341b2a',
      surface3: '#412335',
      text: '#fff0f7',
      textSoft: '#e6c4d5',
      textMuted: '#b893a7',
      darkLine: 'rgba(255, 240, 247, 0.14)',
      darkLineStrong: 'rgba(255, 240, 247, 0.28)',
      darkShadow: '#0a0408',
      ink: '#1e0c18',
    },
  ),
  createPalette(
    'ghiaccio',
    'Ghiaccio',
    'Azzurro freddo, grigio e menta chiara.',
    {
      paper: '#eef2f6',
      paperDeep: '#dbe3ec',
      cream: '#f9fbfd',
      ink: '#101b26',
      ink2: '#1d2e3f',
      inkSoft: '#3c5266',
      muted: '#5d7488',
      line: 'rgba(16, 27, 38, 0.16)',
      lime: '#9ff0e6',
      limeDeep: '#6cd9cc',
      coral: '#ff8f8f',
      sky: '#74c0ff',
      violet: '#a8b4ff',
      yellow: '#ffe08a',
      pink: '#ffb6d5',
    },
    {
      paper: '#0a1118',
      paperDeep: '#060b10',
      surface: '#121d28',
      surface2: '#1a2938',
      surface3: '#22364a',
      text: '#edf4fa',
      textSoft: '#c0d0dd',
      textMuted: '#8fa3b5',
      darkLine: 'rgba(237, 244, 250, 0.14)',
      darkLineStrong: 'rgba(237, 244, 250, 0.28)',
      darkShadow: '#03070b',
      ink: '#0c1620',
    },
  ),
  createPalette(
    'caffe',
    'Caffè',
    'Avorio, oro caldo e arancio bruciato.',
    {
      paper: '#f3ead9',
      paperDeep: '#e5d6bd',
      cream: '#fdf8ee',
      ink: '#241a10',
      ink2: '#3b2a19',
      inkSoft: '#5d4630',
      muted: '#7d6650',
      line: 'rgba(36, 26, 16, 0.16)',
      lime: '#f2c45a',
      limeDeep: '#d9a535',
      coral: '#e2714a',
      sky: '#8ab6c9',
      violet: '#b99cd6',
      yellow: '#ffd98a',
      pink: '#e8a6a0',
    },
    {
      paper: '#15100a',
      paperDeep: '#0d0906',
      surface: '#221a11',
      surface2: '#2e2318',
      surface3: '#3a2d1f',
      text: '#f6efe2',
      textSoft: '#d6c8b3',
      textMuted: '#a89a84',
      darkLine: 'rgba(246, 239, 226, 0.14)',
      darkLineStrong: 'rgba(246, 239, 226, 0.28)',
      darkShadow: '#070402',
      ink: '#1b1209',
      lime: '#f6cf72',
      limeDeep: '#dfb04a',
    },
  ),
]

export const DEFAULT_PALETTE = 'classica'

/** Nomi delle variabili CSS aggiornate da ogni palette. */
export const PALETTE_CSS_VARS: Record<keyof PaletteColors, string> = {
  paper: '--paper',
  paperDeep: '--paper-deep',
  cream: '--cream',
  ink: '--ink',
  ink2: '--ink-2',
  inkSoft: '--ink-soft',
  muted: '--muted',
  line: '--line',
  lime: '--lime',
  limeDeep: '--lime-deep',
  coral: '--coral',
  sky: '--sky',
  violet: '--violet',
  yellow: '--yellow',
  pink: '--pink',
  surface: '--surface',
  surface2: '--surface-2',
  surface3: '--surface-3',
  text: '--text',
  textSoft: '--text-soft',
  textMuted: '--text-muted',
  darkLine: '--dark-line',
  darkLineStrong: '--dark-line-strong',
  darkShadow: '--dark-shadow',
}

export function isPaletteId(value: unknown): value is string {
  return (
    typeof value === 'string' && PALETTES.some((palette) => palette.id === value)
  )
}

export function getPalette(id: string | undefined | null): Palette {
  return (
    PALETTES.find((palette) => palette.id === id) ??
    PALETTES.find((palette) => palette.id === DEFAULT_PALETTE)!
  )
}
