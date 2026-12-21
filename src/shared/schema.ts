import { isValidDateKey } from './history.ts'
import { DEFAULT_PALETTE, isPaletteId } from './palettes.ts'
import type {
  DayRecord,
  Game,
  GameResult,
  Outcome,
  TournamentState,
} from './types'

export const LIMITS = {
  brand: 28,
  heroKicker: 44,
  heroTitleTop: 60,
  heroTitleAccent: 60,
  heroSubtitle: 240,
  scoreboardTitle: 48,
  scoreboardSubtitle: 160,
  gamesTitle: 48,
  gamesSubtitle: 160,
  footerText: 180,
  gameTitle: 48,
  gameEmoji: 16,
  gameUrl: 400,
  maxGames: 60,
  minThreshold: 1,
  maxThreshold: 100,
  maxGameScore: 9_999_999,
  maxHistoryDays: 5000,
  maxDayResults: 100,
} as const

export type ValidationResult =
  | { ok: true; state: TournamentState }
  | { ok: false; error: string }

type Obj = Record<string, unknown>

function isObject(value: unknown): value is Obj {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function cleanLine(value: unknown, max: number): string {
  return typeof value === 'string'
    ? value.replace(/\s+/g, ' ').trim().slice(0, max)
    : ''
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string'
    ? value.replace(/\r\n/g, '\n').trim().slice(0, max)
    : ''
}

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,40}$/
export const URL_PATTERN = /^(https?:\/\/|steam:\/\/)\S+$/i

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export { createId }

/** Minimum score needed to win a game with a numeric max score. */
export function winningScore(maxScore: number, threshold: number): number {
  if (!Number.isFinite(maxScore) || maxScore <= 0) return 0
  return Math.ceil((maxScore * threshold) / 100)
}

export function isWinningScore(
  score: number,
  maxScore: number,
  threshold: number,
): boolean {
  return score >= winningScore(maxScore, threshold)
}

function validateMaxScore(value: unknown): number | null | 'invalid' {
  if (value === null || value === undefined || value === '') return null
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > LIMITS.maxGameScore
  ) {
    return 'invalid'
  }
  return value
}

export function validateTournament(input: unknown): ValidationResult {
  if (!isObject(input)) {
    return { ok: false, error: 'I dati del torneo non sono validi.' }
  }

  const brand = cleanLine(input.brand, LIMITS.brand)
  if (!brand) return { ok: false, error: 'Il nome del sito non può essere vuoto.' }

  const heroKicker = cleanLine(input.heroKicker, LIMITS.heroKicker)
  if (!heroKicker)
    return { ok: false, error: 'Il testo sopra il titolo non può essere vuoto.' }

  const heroTitleTop = cleanLine(input.heroTitleTop, LIMITS.heroTitleTop)
  if (!heroTitleTop)
    return { ok: false, error: 'La prima riga del titolo non può essere vuota.' }

  const heroTitleAccent = cleanLine(
    input.heroTitleAccent,
    LIMITS.heroTitleAccent,
  )
  if (!heroTitleAccent)
    return { ok: false, error: 'La riga in evidenza del titolo non può essere vuota.' }

  const heroSubtitle = cleanText(input.heroSubtitle, LIMITS.heroSubtitle)
  if (!heroSubtitle)
    return { ok: false, error: 'Il sottotitolo del sito non può essere vuoto.' }

  const scoreboardTitle = cleanLine(
    input.scoreboardTitle,
    LIMITS.scoreboardTitle,
  )
  if (!scoreboardTitle)
    return { ok: false, error: 'Il titolo della classifica non può essere vuoto.' }

  const scoreboardSubtitle = cleanText(
    input.scoreboardSubtitle,
    LIMITS.scoreboardSubtitle,
  )
  const gamesTitle = cleanLine(input.gamesTitle, LIMITS.gamesTitle)
  if (!gamesTitle)
    return { ok: false, error: 'Il titolo della lista giochi non può essere vuoto.' }

  const gamesSubtitle = cleanText(input.gamesSubtitle, LIMITS.gamesSubtitle)
  const footerText = cleanText(input.footerText, LIMITS.footerText)
  const palette = isPaletteId(input.palette) ? input.palette : DEFAULT_PALETTE

  const winThreshold = input.winThreshold
  if (
    typeof winThreshold !== 'number' ||
    !Number.isInteger(winThreshold) ||
    winThreshold < LIMITS.minThreshold ||
    winThreshold > LIMITS.maxThreshold
  ) {
    return {
      ok: false,
      error: `La percentuale per vincere deve essere un numero intero tra ${LIMITS.minThreshold} e ${LIMITS.maxThreshold}.`,
    }
  }

  if (!Array.isArray(input.games) || input.games.length === 0) {
    return {
      ok: false,
      error: 'Aggiungi almeno un gioco alla lista prima di salvare.',
    }
  }
  if (input.games.length > LIMITS.maxGames) {
    return {
      ok: false,
      error: `La lista può contenere al massimo ${LIMITS.maxGames} giochi.`,
    }
  }

  const games: Game[] = []
  const usedIds = new Set<string>()
  for (let index = 0; index < input.games.length; index += 1) {
    const raw = input.games[index]
    if (!isObject(raw)) {
      return { ok: false, error: `Il gioco ${index + 1} non è valido.` }
    }
    const title = cleanLine(raw.title, LIMITS.gameTitle)
    if (!title) {
      return {
        ok: false,
        error: `Il titolo del gioco ${index + 1} non può essere vuoto.`,
      }
    }
    const emoji = cleanLine(raw.emoji, LIMITS.gameEmoji)
    if (!emoji) {
      return { ok: false, error: `Scegli un'emoji per «${title}».` }
    }
    const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : ''
    if (rawUrl.length > LIMITS.gameUrl) {
      return {
        ok: false,
        error: `Il link di «${title}» è troppo lungo (massimo ${LIMITS.gameUrl} caratteri).`,
      }
    }
    if (rawUrl && !URL_PATTERN.test(rawUrl)) {
      return {
        ok: false,
        error: `Il link di «${title}» deve iniziare con http://, https:// o steam://.`,
      }
    }
    const maxScore = validateMaxScore(raw.maxScore)
    if (maxScore === 'invalid') {
      return {
        ok: false,
        error: `Il punteggio massimo di «${title}» deve essere un numero intero tra 1 e ${LIMITS.maxGameScore}.`,
      }
    }
    let id =
      typeof raw.id === 'string' && ID_PATTERN.test(raw.id) ? raw.id : ''
    if (!id || usedIds.has(id)) id = createId('g')
    while (usedIds.has(id)) id = createId('g')
    usedIds.add(id)
    games.push({ id, emoji, title, url: rawUrl, maxScore })
  }

  if (input.history !== undefined && !Array.isArray(input.history)) {
    return { ok: false, error: 'Lo storico delle sfide non è valido.' }
  }
  const rawHistory = Array.isArray(input.history) ? input.history : []
  if (rawHistory.length > LIMITS.maxHistoryDays) {
    return {
      ok: false,
      error: `Lo storico può contenere al massimo ${LIMITS.maxHistoryDays} giornate.`,
    }
  }

  const history: DayRecord[] = []
  const usedDates = new Set<string>()
  for (const rawDay of rawHistory) {
    if (!isObject(rawDay)) {
      return { ok: false, error: 'Una giornata dello storico non è valida.' }
    }
    if (!isValidDateKey(rawDay.date)) {
      return { ok: false, error: 'Una data dello storico non è valida.' }
    }
    if (usedDates.has(rawDay.date)) {
      return {
        ok: false,
        error: `Lo storico contiene due volte il giorno ${rawDay.date}.`,
      }
    }
    usedDates.add(rawDay.date)
    if (!Array.isArray(rawDay.results) || rawDay.results.length === 0) {
      return {
        ok: false,
        error: `La giornata del ${rawDay.date} non contiene risultati.`,
      }
    }
    if (rawDay.results.length > LIMITS.maxDayResults) {
      return {
        ok: false,
        error: `Una giornata può contenere al massimo ${LIMITS.maxDayResults} risultati.`,
      }
    }
    const results: GameResult[] = []
    for (const rawResult of rawDay.results) {
      if (!isObject(rawResult)) {
        return { ok: false, error: 'Un risultato dello storico non è valido.' }
      }
      const title = cleanLine(rawResult.title, LIMITS.gameTitle)
      const emoji = cleanLine(rawResult.emoji, LIMITS.gameEmoji)
      if (!title || !emoji) {
        return {
          ok: false,
          error: 'Un risultato dello storico non ha titolo o emoji.',
        }
      }
      const outcome = rawResult.outcome
      if (outcome !== 'win' && outcome !== 'lose') {
        return {
          ok: false,
          error: `Il risultato di «${title}» deve essere vinto o perso.`,
        }
      }
      const maxScore = validateMaxScore(rawResult.maxScore)
      if (maxScore === 'invalid') {
        return {
          ok: false,
          error: `Il punteggio massimo registrato per «${title}» non è valido.`,
        }
      }
      let score: number | null = null
      if (maxScore !== null) {
        if (
          typeof rawResult.score !== 'number' ||
          !Number.isInteger(rawResult.score) ||
          rawResult.score < 0 ||
          rawResult.score > LIMITS.maxGameScore
        ) {
          return {
            ok: false,
            error: `Il punteggio registrato per «${title}» non è valido.`,
          }
        }
        score = rawResult.score
      }
      const rawUrl = typeof rawResult.url === 'string' ? rawResult.url.trim() : ''
      const url = rawUrl.slice(0, LIMITS.gameUrl)
      const gameId =
        typeof rawResult.gameId === 'string' &&
        ID_PATTERN.test(rawResult.gameId)
          ? rawResult.gameId
          : createId('g')
      const at =
        typeof rawResult.at === 'number' &&
        Number.isFinite(rawResult.at) &&
        rawResult.at >= 0
          ? Math.round(rawResult.at)
          : 0
      results.push({
        gameId,
        emoji,
        title,
        url: URL_PATTERN.test(url) ? url : '',
        outcome: outcome as Outcome,
        score,
        maxScore,
        at,
      })
    }
    const updatedAt =
      typeof rawDay.updatedAt === 'number' &&
      Number.isFinite(rawDay.updatedAt) &&
      rawDay.updatedAt >= 0
        ? Math.round(rawDay.updatedAt)
        : 0
    history.push({ date: rawDay.date, results, updatedAt })
  }
  history.sort((a, b) => a.date.localeCompare(b.date))

  const updatedAt =
    typeof input.updatedAt === 'number' &&
    Number.isFinite(input.updatedAt) &&
    input.updatedAt >= 0
      ? input.updatedAt
      : 0

  return {
    ok: true,
    state: {
      version: 2,
      brand,
      heroKicker,
      heroTitleTop,
      heroTitleAccent,
      heroSubtitle,
      scoreboardTitle,
      scoreboardSubtitle,
      gamesTitle,
      gamesSubtitle,
      footerText,
      palette,
      winThreshold,
      games,
      history,
      updatedAt,
    },
  }
}

function randomUnit(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    return buffer[0]! / 4294967296
  }
  return Math.random()
}

export function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0
  return Math.min(maxExclusive - 1, Math.floor(randomUnit() * maxExclusive))
}

export function pickRandomGame(
  games: Game[],
  excludeId?: string | null,
): Game | null {
  if (games.length === 0) return null
  const pool =
    games.length > 1 && excludeId
      ? games.filter((game) => game.id !== excludeId)
      : games
  const source = pool.length > 0 ? pool : games
  return source[randomInt(source.length)] ?? null
}

export function randomDieFace(): number {
  return randomInt(6) + 1
}
