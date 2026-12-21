import {
  DEFAULT_PALETTE,
  PALETTE_CSS_VARS,
  getPalette,
  type PaletteColors,
} from '../shared/palettes'

export type Theme = 'light' | 'dark'

const THEME_KEY = 'trio-arena:theme'

export function loadTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Applica la palette scelta scrivendo le variabili CSS su <html>. */
export function applyPalette(paletteId: string, theme: Theme): void {
  try {
    const palette = getPalette(paletteId)
    const colors = theme === 'dark' ? palette.dark : palette.light
    const root = document.documentElement
    root.setAttribute('data-palette', palette.id)
    for (const [token, cssVar] of Object.entries(PALETTE_CSS_VARS)) {
      root.style.setProperty(cssVar, colors[token as keyof PaletteColors])
    }
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', colors.paper)
  } catch {
    // Storage or DOM can be unavailable in some embedded views.
  }
}

export function applyTheme(
  theme: Theme,
  paletteId: string = DEFAULT_PALETTE,
): void {
  try {
    const root = document.documentElement
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark')
    } else {
      root.removeAttribute('data-theme')
    }
    window.localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Storage can be unavailable in private modes.
  }
  applyPalette(paletteId, theme)
}
