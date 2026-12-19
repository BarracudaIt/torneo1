import type { DayRecord, GameResult } from './types'

/** Week starts on Monday. Keys are local calendar dates in YYYY-MM-DD format. */

export const WEEKDAY_SHORT = [
  'Lun',
  'Mar',
  'Mer',
  'Gio',
  'Ven',
  'Sab',
  'Dom',
] as const

const WEEKDAY_LONG = [
  'lunedì',
  'martedì',
  'mercoledì',
  'giovedì',
  'venerdì',
  'sabato',
  'domenica',
] as const

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function localDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function isValidDateKey(key: unknown): key is string {
  return typeof key === 'string' && parseDateKey(key) !== null
}

export function shiftDateKey(key: string, days: number): string {
  const date = parseDateKey(key) ?? new Date()
  date.setDate(date.getDate() + days)
  return localDateKey(date)
}

/** Monday of the week that contains the date. */
export function startOfWeekKey(key: string): string {
  const date = parseDateKey(key) ?? new Date()
  const offset = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - offset)
  return localDateKey(date)
}

export function weekdayIndex(key: string): number {
  const date = parseDateKey(key) ?? new Date()
  return (date.getDay() + 6) % 7
}

export type DayStats = {
  points: number
  played: number
  wins: number
  losses: number
}

export function dayStats(day: DayRecord): DayStats {
  let wins = 0
  for (const result of day.results) {
    if (result.outcome === 'win') wins += 1
  }
  return {
    points: wins,
    played: day.results.length,
    wins,
    losses: day.results.length - wins,
  }
}

export function resultPoints(result: GameResult): number {
  return result.outcome === 'win' ? 1 : 0
}

export function todayRecord(
  history: DayRecord[],
  todayKey: string = localDateKey(),
): DayRecord | null {
  return history.find((day) => day.date === todayKey) ?? null
}

export type WeekDaySlot = {
  date: string
  weekdayShort: string
  dayNumber: string
  isToday: boolean
  isFuture: boolean
  stats: DayStats | null
}

/** The seven days (Monday to Sunday) of the week that contains todayKey. */
export function getWeekSlots(
  history: DayRecord[],
  todayKey: string = localDateKey(),
): WeekDaySlot[] {
  const monday = startOfWeekKey(todayKey)
  const byDate = new Map(history.map((day) => [day.date, day]))
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDateKey(monday, index)
    const day = byDate.get(date)
    const parsed = parseDateKey(date)
    return {
      date,
      weekdayShort: WEEKDAY_SHORT[index] ?? '',
      dayNumber: parsed ? String(parsed.getDate()) : '',
      isToday: date === todayKey,
      isFuture: date > todayKey,
      stats: day ? dayStats(day) : null,
    }
  })
}

export type WeekGroup = {
  weekStart: string
  isCurrent: boolean
  days: DayRecord[]
  daysPlayed: number
  points: number
  played: number
  bestPoints: number
}

/** All history grouped by week, newest week first and newest day first. */
export function groupHistoryByWeek(
  history: DayRecord[],
  todayKey: string = localDateKey(),
): WeekGroup[] {
  const currentWeek = startOfWeekKey(todayKey)
  const buckets = new Map<string, DayRecord[]>()
  for (const day of history) {
    const weekStart = startOfWeekKey(day.date)
    const bucket = buckets.get(weekStart)
    if (bucket) bucket.push(day)
    else buckets.set(weekStart, [day])
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([weekStart, days]) => {
      const sortedDays = [...days].sort((a, b) => b.date.localeCompare(a.date))
      let points = 0
      let played = 0
      let bestPoints = 0
      for (const day of sortedDays) {
        const stats = dayStats(day)
        points += stats.points
        played += stats.played
        if (stats.points > bestPoints) bestPoints = stats.points
      }
      return {
        weekStart,
        isCurrent: weekStart === currentWeek,
        days: sortedDays,
        daysPlayed: sortedDays.length,
        points,
        played,
        bestPoints,
      }
    })
}

export type OverallStats = {
  days: number
  points: number
  played: number
  bestDayDate: string | null
  bestDayPoints: number
}

export function overallStats(history: DayRecord[]): OverallStats {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date))
  let points = 0
  let played = 0
  let bestDayDate: string | null = null
  let bestDayPoints = 0
  for (const day of sorted) {
    const stats = dayStats(day)
    points += stats.points
    played += stats.played
    if (bestDayDate === null || stats.points > bestDayPoints) {
      bestDayDate = day.date
      bestDayPoints = stats.points
    }
  }
  return { days: sorted.length, points, played, bestDayDate, bestDayPoints }
}

/* ------------------------------- Formatting ------------------------------- */

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('it-IT').format(value)
}

/** "Lunedì 15 dicembre" (or "Lunedì 15 dicembre 2026") */
export function formatDayLong(key: string, withYear = false): string {
  const date = parseDateKey(key)
  if (!date) return key
  const weekday = WEEKDAY_LONG[weekdayIndex(key)] ?? ''
  const rest = new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' as const } : {}),
  }).format(date)
  const label = `${weekday} ${rest}`
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** "15 dic" (or "15 dic 2025" when the year differs from referenceYear) */
export function formatDayShort(key: string, referenceYear?: number): string {
  const date = parseDateKey(key)
  if (!date) return key
  const currentYear = referenceYear ?? new Date().getFullYear()
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== currentYear
      ? { year: 'numeric' as const }
      : {}),
  }).format(date)
}

/** "15–21 dic 2026" or "29 dic 2025 – 4 gen 2026" */
export function formatWeekRange(mondayKey: string): string {
  const start = parseDateKey(mondayKey)
  if (!start) return mondayKey
  const end = parseDateKey(shiftDateKey(mondayKey, 6))
  if (!end) return mondayKey
  const sameYear = start.getFullYear() === end.getFullYear()
  const sameMonth = sameYear && start.getMonth() === end.getMonth()
  const dayFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric' })
  const dayMonthFmt = new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'short',
  })
  const fullFmt = new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  if (sameMonth) return `${dayFmt.format(start)}–${fullFmt.format(end)}`
  if (sameYear) return `${dayMonthFmt.format(start)} – ${fullFmt.format(end)}`
  return `${fullFmt.format(start)} – ${fullFmt.format(end)}`
}
