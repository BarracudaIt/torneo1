import { describe, expect, test } from 'bun:test'
import { DEFAULT_STATE } from '../src/shared/defaults'
import {
  dayStats,
  getWeekSlots,
  groupHistoryByWeek,
  localDateKey,
  overallStats,
  parseDateKey,
  shiftDateKey,
  startOfWeekKey,
  todayRecord,
} from '../src/shared/history'
import {
  isWinningScore,
  pickRandomGame,
  randomDieFace,
  validateTournament,
  winningScore,
} from '../src/shared/schema'
import type { DayRecord, GameResult } from '../src/shared/types'

function makeResult(overrides: Partial<GameResult> = {}): GameResult {
  return {
    gameId: 'g1',
    emoji: '🌍',
    title: 'Geoguesser',
    url: 'https://www.geoguessr.com/it/daily-challenges',
    outcome: 'win',
    score: null,
    maxScore: null,
    at: 1,
    ...overrides,
  }
}

function makeDay(date: string, results: GameResult[]): DayRecord {
  return { date, results, updatedAt: 1 }
}

describe('validateTournament', () => {
  test('accepts the solo defaults: 18 games, threshold 75 and empty history', () => {
    const result = validateTournament(structuredClone(DEFAULT_STATE))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(2)
    expect(result.state.brand).toBe('TORNEO GIOCHINI')
    expect(result.state.winThreshold).toBe(75)
    expect(result.state.history).toEqual([])
    expect(result.state.games).toHaveLength(18)
    expect(
      result.state.games
        .filter((game) => game.maxScore !== null)
        .map((game) => [game.title, game.maxScore]),
    ).toEqual([
      ['Geoguesser', 25000],
      ['Gioco ASTA', 9000],
      ['Quanto è grosso??', 500],
    ])
    expect(result.state.games.find((game) => game.title === 'Safari Cannon')?.url).toBe(
      'steam://run/1787030',
    )
  })

  test('trims text and regenerates duplicate or unsafe game ids', () => {
    const input = structuredClone(DEFAULT_STATE)
    input.brand = '  Nuovo   Torneo  '
    input.games[1]!.id = input.games[0]!.id
    input.games[2]!.id = 'bad id!'
    const result = validateTournament(input)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.brand).toBe('Nuovo Torneo')
    expect(result.state.games[0]!.id).not.toBe(result.state.games[1]!.id)
    expect(result.state.games[2]!.id).not.toBe('bad id!')
  })

  test('validates the win percentage', () => {
    for (const value of [0, 101, 75.5, -10, Number.NaN, '75']) {
      const input = structuredClone(DEFAULT_STATE) as unknown as Record<string, unknown>
      input.winThreshold = value
      expect(validateTournament(input).ok).toBe(false)
    }
    for (const value of [1, 50, 75, 100]) {
      const input = structuredClone(DEFAULT_STATE)
      input.winThreshold = value
      expect(validateTournament(input).ok).toBe(true)
    }
  })

  test('validates games: title, emoji, link and optional max score', () => {
    const noGames = { ...structuredClone(DEFAULT_STATE), games: [] }
    expect(validateTournament(noGames).ok).toBe(false)

    const noTitle = structuredClone(DEFAULT_STATE)
    noTitle.games[0]!.title = '   '
    expect(validateTournament(noTitle).ok).toBe(false)

    const noEmoji = structuredClone(DEFAULT_STATE)
    noEmoji.games[2]!.emoji = ''
    expect(validateTournament(noEmoji).ok).toBe(false)

    for (const url of ['javascript:alert(1)', 'ftp://example.com', 'https://', 'non-un-link']) {
      const badUrl = structuredClone(DEFAULT_STATE)
      badUrl.games[0]!.url = url
      expect(validateTournament(badUrl).ok).toBe(false)
    }

    const emptyUrl = structuredClone(DEFAULT_STATE)
    emptyUrl.games[0]!.url = ''
    expect(validateTournament(emptyUrl).ok).toBe(true)

    for (const maxScore of [0, -5, 1.5, 10_000_000]) {
      const badScore = structuredClone(DEFAULT_STATE)
      badScore.games[0]!.maxScore = maxScore
      expect(validateTournament(badScore).ok).toBe(false)
    }

    const noMaxScore = structuredClone(DEFAULT_STATE)
    noMaxScore.games[0]!.maxScore = null
    noMaxScore.games[1]!.maxScore = 1234
    const result = validateTournament(noMaxScore)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.games[0]!.maxScore).toBeNull()
    expect(result.state.games[1]!.maxScore).toBe(1234)
  })

  test('validates history, sorts days and sanitizes snapshots', () => {
    const input = structuredClone(DEFAULT_STATE)
    input.history = [
      makeDay('2026-12-15', [
        makeResult({
          outcome: 'win',
          score: 19000,
          maxScore: 25000,
          at: 20,
          url: 'javascript:alert(1)',
        }),
        makeResult({ gameId: 'g2', title: 'Fooduesser', outcome: 'lose', at: 10 }),
      ]),
      makeDay('2026-12-14', [makeResult({ at: 5 })]),
    ]
    const result = validateTournament(input)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.history.map((day) => day.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
    ])
    expect(result.state.history[1]!.results[0]!.url).toBe('')
    expect(result.state.history[1]!.results[0]!.score).toBe(19000)
    expect(result.state.history[1]!.results[1]!.score).toBeNull()
  })

  test('rejects invalid history entries', () => {
    const cases: ((input: typeof DEFAULT_STATE) => void)[] = [
      (input) => {
        input.history = [makeDay('2026-12-14', [makeResult()]), makeDay('2026-12-14', [makeResult()])]
      },
      (input) => {
        input.history = [makeDay('2026-02-30', [makeResult()])]
      },
      (input) => {
        input.history = [makeDay('2026-12-14', [])]
      },
      (input) => {
        input.history = [makeDay('2026-12-14', [makeResult({ outcome: 'draw' as 'win' })])]
      },
      (input) => {
        input.history = [
          makeDay('2026-12-14', [makeResult({ maxScore: 500, score: null })]),
        ]
      },
      (input) => {
        input.history = [
          makeDay('2026-12-14', [makeResult({ maxScore: 500, score: -1 })]),
        ]
      },
      (input) => {
        ;(input as unknown as Record<string, unknown>).history = 'nope'
      },
    ]
    for (const mutate of cases) {
      const input = structuredClone(DEFAULT_STATE)
      mutate(input)
      expect(validateTournament(input).ok).toBe(false)
    }
  })
})

describe('scoring helpers', () => {
  test('winning score is the threshold percentage, rounded up', () => {
    expect(winningScore(25000, 75)).toBe(18750)
    expect(winningScore(9000, 75)).toBe(6750)
    expect(winningScore(500, 75)).toBe(375)
    expect(winningScore(101, 75)).toBe(76)
    expect(winningScore(500, 1)).toBe(5)
    expect(winningScore(500, 100)).toBe(500)
  })

  test('reaching the threshold wins, one point less loses', () => {
    expect(isWinningScore(18750, 25000, 75)).toBe(true)
    expect(isWinningScore(18749, 25000, 75)).toBe(false)
    expect(isWinningScore(6750, 9000, 75)).toBe(true)
    expect(isWinningScore(6749, 9000, 75)).toBe(false)
    expect(isWinningScore(375, 500, 75)).toBe(true)
    expect(isWinningScore(374, 500, 75)).toBe(false)
    expect(isWinningScore(500, 500, 100)).toBe(true)
    expect(isWinningScore(499, 500, 100)).toBe(false)
  })
})

describe('history helpers', () => {
  test('date keys, week start and local date formatting', () => {
    expect(localDateKey(new Date(2026, 11, 5))).toBe('2026-12-05')
    expect(parseDateKey('2026-12-05')?.getDate()).toBe(5)
    expect(parseDateKey('2026-02-30')).toBeNull()
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(startOfWeekKey('2026-12-14')).toBe('2026-12-14') // Monday
    expect(startOfWeekKey('2026-12-20')).toBe('2026-12-14') // Sunday
    expect(startOfWeekKey('2026-12-21')).toBe('2026-12-21') // next Monday
  })

  test('builds the Monday-to-Sunday slots of the current week', () => {
    const history = [
      makeDay('2026-12-13', [makeResult()]), // previous week, ignored by slots
      makeDay('2026-12-14', [
        makeResult(),
        makeResult({ outcome: 'lose' }),
        makeResult(),
      ]),
      makeDay('2026-12-15', [makeResult({ outcome: 'lose' })]),
    ]
    const slots = getWeekSlots(history, '2026-12-15')
    expect(slots.map((slot) => slot.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ])
    expect(slots.map((slot) => slot.weekdayShort)).toEqual([
      'Lun',
      'Mar',
      'Mer',
      'Gio',
      'Ven',
      'Sab',
      'Dom',
    ])
    expect(slots[1]!.isToday).toBe(true)
    expect(slots.filter((slot) => slot.isToday)).toHaveLength(1)
    expect(slots[0]!.stats).toEqual({ points: 2, played: 3, wins: 2, losses: 1 })
    expect(slots[1]!.stats).toEqual({ points: 0, played: 1, wins: 0, losses: 1 })
    expect(slots[2]!.stats).toBeNull()
    expect(slots[2]!.isFuture).toBe(true)
    expect(slots[0]!.isFuture).toBe(false)
  })

  test('groups all days by week, newest first, with weekly totals', () => {
    const history = [
      makeDay('2026-11-30', [
        makeResult(),
        makeResult({ outcome: 'lose' }),
      ]),
      makeDay('2026-12-09', [
        makeResult(),
        makeResult(),
      ]),
      makeDay('2026-12-14', [
        makeResult(),
        makeResult(),
        makeResult(),
        makeResult({ outcome: 'lose' }),
      ]),
      makeDay('2026-12-15', [makeResult({ outcome: 'lose' })]),
    ]
    const weeks = groupHistoryByWeek(history, '2026-12-15')
    expect(weeks.map((week) => week.weekStart)).toEqual([
      '2026-12-14',
      '2026-12-07',
      '2026-11-30',
    ])
    expect(weeks[0]!.isCurrent).toBe(true)
    expect(weeks[1]!.isCurrent).toBe(false)
    expect(weeks[0]!.days.map((day) => day.date)).toEqual([
      '2026-12-15',
      '2026-12-14',
    ])
    expect(weeks[0]).toMatchObject({
      daysPlayed: 2,
      points: 3,
      played: 5,
      bestPoints: 3,
    })
    expect(weeks[1]).toMatchObject({
      daysPlayed: 1,
      points: 2,
      played: 2,
      bestPoints: 2,
    })
    expect(weeks[2]).toMatchObject({
      daysPlayed: 1,
      points: 1,
      played: 2,
      bestPoints: 1,
    })
  })

  test('daily and overall stats, today lookup', () => {
    const day = makeDay('2026-12-15', [
      makeResult(),
      makeResult({ outcome: 'lose' }),
      makeResult(),
    ])
    expect(dayStats(day)).toEqual({ points: 2, played: 3, wins: 2, losses: 1 })
    expect(todayRecord([day], '2026-12-15')).toBe(day)
    expect(todayRecord([day], '2026-12-16')).toBeNull()

    const history = [
      day,
      makeDay('2026-12-14', [makeResult(), makeResult(), makeResult()]),
      makeDay('2026-12-13', [makeResult({ outcome: 'lose' })]),
    ]
    expect(overallStats(history)).toEqual({
      days: 3,
      points: 5,
      played: 7,
      bestDayDate: '2026-12-14',
      bestDayPoints: 3,
    })
    expect(overallStats([])).toEqual({
      days: 0,
      points: 0,
      played: 0,
      bestDayDate: null,
      bestDayPoints: 0,
    })
  })
})

describe('random draw helpers', () => {
  test('skips the previous game when another one is available', () => {
    const games = DEFAULT_STATE.games
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const picked = pickRandomGame(games, 'g1')
      expect(picked).not.toBeNull()
      expect(picked!.id).not.toBe('g1')
    }
  })

  test('returns the only game even if it was drawn before', () => {
    const only = [DEFAULT_STATE.games[0]!]
    expect(pickRandomGame(only, only[0]!.id)?.id).toBe(only[0]!.id)
    expect(pickRandomGame([], 'g1')).toBeNull()
  })

  test('die faces stay between 1 and 6', () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const face = randomDieFace()
      expect(Number.isInteger(face)).toBe(true)
      expect(face).toBeGreaterThanOrEqual(1)
      expect(face).toBeLessThanOrEqual(6)
    }
  })
})
