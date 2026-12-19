import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  WEEKDAY_SHORT,
  dayStats,
  formatDayLong,
  formatDayShort,
  formatNumber,
  formatWeekRange,
  getWeekSlots,
  groupHistoryByWeek,
  localDateKey,
  overallStats,
  weekdayIndex,
  type WeekDaySlot,
} from '../../shared/history'
import type { DayRecord, TournamentState } from '../../shared/types'
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  CrownIcon,
  DieIcon,
  ExternalIcon,
} from './Icons'
import { Reveal } from './Reveal'

type ScoreboardProps = {
  state: TournamentState
  onDraw: () => void
}

export function Scoreboard({ state, onDraw }: ScoreboardProps) {
  const todayKey = localDateKey()
  const currentYear = new Date().getFullYear()
  const weekSlots = useMemo(
    () => getWeekSlots(state.history, todayKey),
    [state.history, todayKey],
  )
  const weeks = useMemo(
    () => groupHistoryByWeek(state.history, todayKey),
    [state.history, todayKey],
  )
  const overall = useMemo(() => overallStats(state.history), [state.history])

  const weekPoints = weekSlots.reduce(
    (sum, slot) => sum + (slot.stats?.points ?? 0),
    0,
  )
  const weekPlayed = weekSlots.reduce(
    (sum, slot) => sum + (slot.stats?.played ?? 0),
    0,
  )
  const weekDaysPlayed = weekSlots.filter(
    (slot) => (slot.stats?.played ?? 0) > 0,
  ).length
  const maxDayPoints = Math.max(
    1,
    ...weekSlots.map((slot) => slot.stats?.points ?? 0),
  )
  const todaySlot = weekSlots.find((slot) => slot.isToday)
  const todayPoints = todaySlot?.stats?.points ?? 0
  const todayPlayed = todaySlot?.stats?.played ?? 0
  const weekRange = formatWeekRange(weekSlots[0]?.date ?? todayKey)

  const [openDay, setOpenDay] = useState<string | null>(() => {
    const latest = [...state.history].sort((a, b) =>
      b.date.localeCompare(a.date),
    )[0]
    return latest?.date ?? ''
  })

  // Expand the latest day automatically when history changes (first result,
  // a deleted day, a day coming from the admin panel).
  useEffect(() => {
    if (state.history.length === 0) return
    setOpenDay((current) => {
      if (current && state.history.some((day) => day.date === current)) {
        return current
      }
      const latest = [...state.history].sort((a, b) =>
        b.date.localeCompare(a.date),
      )[0]
      return latest?.date ?? current
    })
  }, [state.history])

  return (
    <section
      className="section scoreboard"
      id="classifica"
      aria-labelledby="scoreboard-title"
    >
      <Reveal className="section-head">
        <div className="section-head__copy">
          <p className="eyebrow">
            <span className="eyebrow__mark" aria-hidden="true" />
            La classifica
          </p>
          <h2 id="scoreboard-title" className="section-title">
            {state.scoreboardTitle}
          </h2>
          {state.scoreboardSubtitle && (
            <p className="section-sub">{state.scoreboardSubtitle}</p>
          )}
        </div>
        <div className="section-stamp" aria-hidden="true">
          <CrownIcon size={18} />
          <span>Da lunedì a domenica</span>
        </div>
      </Reveal>

      <Reveal className="week-reveal">
        <article className="week-card">
          <span className="week-card__decor" aria-hidden="true">
            ✦
          </span>
          <div className="week-card__summary">
            <p className="week-card__eyebrow">
              <span className="live-dot" aria-hidden="true" />
              Questa settimana
            </p>
            <p className="week-card__range">{weekRange}</p>

            <div className="week-card__score-row">
              <span className="week-card__score" key={weekPoints}>
                {weekPoints}
              </span>
              <div className="week-card__score-copy">
                <span className="week-card__unit">
                  {weekPoints === 1 ? 'punto' : 'punti'}
                </span>
                <span className="week-card__detail">
                  {weekDaysPlayed}{' '}
                  {weekDaysPlayed === 1 ? 'giornata' : 'giornate'} · {weekPlayed}{' '}
                  {weekPlayed === 1 ? 'gioco' : 'giochi'}
                </span>
              </div>
            </div>

            <div className="week-card__today">
              {todayPlayed > 0 ? (
                <span className="week-card__today-pill">
                  <CheckIcon size={14} aria-hidden="true" />
                  Oggi: {todayPoints} {todayPoints === 1 ? 'punto' : 'punti'} in{' '}
                  {todayPlayed} {todayPlayed === 1 ? 'gioco' : 'giochi'}
                </span>
              ) : (
                <span className="week-card__today-pill is-empty">
                  <DieIcon size={14} aria-hidden="true" />
                  Oggi non hai ancora giocato
                </span>
              )}
              <button
                type="button"
                className="text-btn week-card__cta"
                onClick={onDraw}
              >
                {todayPlayed > 0
                  ? 'Continua il torneo'
                  : 'Inizia il torneo di oggi'}
                <ArrowRightIcon size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className="week-bars"
            role="list"
            aria-label="Punti dei sette giorni di questa settimana"
          >
            {weekSlots.map((slot) => (
              <WeekBar
                key={slot.date}
                slot={slot}
                maxDayPoints={maxDayPoints}
              />
            ))}
          </div>
        </article>
      </Reveal>

      <div className="history-head">
        <div>
          <h3 className="history-head__title">Giorno per giorno</h3>
          <p className="history-head__sub">
            Tutte le sfide, con lo storico completo settimana dopo settimana.
          </p>
        </div>
        <div className="history-stats" aria-label="Statistiche totali">
          <div className="history-stat">
            <strong>{overall.days}</strong>
            <span>{overall.days === 1 ? 'giornata' : 'giornate'}</span>
          </div>
          <div className="history-stat">
            <strong>{overall.points}</strong>
            <span>
              {overall.points === 1 ? 'punto totale' : 'punti totali'}
            </span>
          </div>
          <div className="history-stat">
            <strong>{overall.bestDayPoints}</strong>
            <span>
              record
              {overall.bestDayDate
                ? ` · ${formatDayShort(overall.bestDayDate, currentYear)}`
                : ''}
            </span>
          </div>
        </div>
      </div>

      {weeks.length === 0 ? (
        <div className="history-empty">
          <span className="history-empty__emoji" aria-hidden="true">
            🎲
          </span>
          <h3>La classifica è ancora vuota</h3>
          <p>
            Gioca il primo torneo di oggi: il punteggio finirà qui, insieme a
            tutti i giorni successivi.
          </p>
          <button type="button" className="btn btn-dark" onClick={onDraw}>
            <DieIcon size={18} aria-hidden="true" />
            Inizia il torneo
          </button>
        </div>
      ) : (
        <div className="history-weeks">
          {weeks.map((week) => (
            <section
              className="history-week"
              key={week.weekStart}
              aria-label={
                week.isCurrent
                  ? 'Questa settimana'
                  : `Settimana del ${formatDayShort(week.weekStart, currentYear)}`
              }
            >
              <header className="history-week__head">
                <div className="history-week__title">
                  <h3>
                    {week.isCurrent
                      ? 'Questa settimana'
                      : `Settimana del ${formatDayShort(week.weekStart, currentYear)}`}
                  </h3>
                  <span>{formatWeekRange(week.weekStart)}</span>
                </div>
                <span className="history-week__total">
                  <strong>{week.points}</strong>{' '}
                  {week.points === 1 ? 'punto' : 'punti'} · {week.daysPlayed}{' '}
                  {week.daysPlayed === 1 ? 'giorno' : 'giorni'}
                </span>
              </header>

              <div className="history-days">
                {week.days.map((day) => (
                  <DayCard
                    key={day.date}
                    day={day}
                    todayKey={todayKey}
                    currentYear={currentYear}
                    open={openDay === day.date}
                    onToggle={() =>
                      setOpenDay(openDay === day.date ? '' : day.date)
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

function WeekBar({
  slot,
  maxDayPoints,
}: {
  slot: WeekDaySlot
  maxDayPoints: number
}) {
  const points = slot.stats?.points ?? 0
  const played = slot.stats?.played ?? 0
  const height = points > 0 ? Math.max(12, Math.round((points / maxDayPoints) * 100)) : 0
  const label = `${
    slot.isToday ? 'Oggi, ' : ''
  }${slot.weekdayShort} ${slot.dayNumber}: ${
    played > 0
      ? `${points} ${points === 1 ? 'punto' : 'punti'} in ${played} ${
          played === 1 ? 'gioco' : 'giochi'
        }`
      : 'nessuna partita'
  }`

  return (
    <div
      className={`week-bar${slot.isToday ? ' is-today' : ''}${
        slot.isFuture ? ' is-future' : ''
      }${points === 0 ? ' is-zero' : ''}`}
      role="listitem"
      aria-label={label}
      title={label}
    >
      <span className="week-bar__value" aria-hidden="true">
        {points > 0 ? points : ''}
      </span>
      <div className="week-bar__track" aria-hidden="true">
        <span
          className="week-bar__fill"
          style={
            {
              '--bar-h': points > 0 ? `${height}%` : '4px',
            } as CSSProperties
          }
        />
      </div>
      <span className="week-bar__day" aria-hidden="true">
        {slot.weekdayShort}
      </span>
      <span className="week-bar__date" aria-hidden="true">
        {slot.dayNumber}
      </span>
    </div>
  )
}

function DayCard({
  day,
  todayKey,
  currentYear,
  open,
  onToggle,
}: {
  day: DayRecord
  todayKey: string
  currentYear: number
  open: boolean
  onToggle: () => void
}) {
  const stats = dayStats(day)
  const isToday = day.date === todayKey
  const panelId = `day-panel-${day.date}`

  return (
    <article
      className={`day-card${open ? ' is-open' : ''}${isToday ? ' is-today' : ''}`}
    >
      <button
        type="button"
        className="day-card__head"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
      >
        <span className="day-card__date">
          <span className="day-card__weekday">
            {isToday ? 'Oggi' : (WEEKDAY_SHORT[weekdayIndex(day.date)] ?? '')}
          </span>
          <span className="day-card__datelabel">
            {isToday
              ? formatDayLong(day.date)
              : formatDayShort(day.date, currentYear)}
          </span>
        </span>

        <span className="day-card__dots" aria-hidden="true">
          {day.results.slice(0, 10).map((entry, index) => (
            <i
              key={`${entry.gameId}-${index}`}
              className={`result-dot is-${entry.outcome}`}
            />
          ))}
          {day.results.length > 10 && (
            <span className="result-dot__more">
              +{day.results.length - 10}
            </span>
          )}
        </span>

        <span className="day-card__score">
          <strong>{stats.points}</strong>
          <span>{stats.points === 1 ? 'punto' : 'punti'}</span>
          <small>
            {stats.played} {stats.played === 1 ? 'gioco' : 'giochi'}
          </small>
        </span>

        <ChevronDownIcon
          size={18}
          className="day-card__chevron"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="day-card__panel" id={panelId}>
          <ul className="day-results">
            {day.results.map((entry, index) => (
              <li
                key={`${entry.gameId}-${entry.at}-${index}`}
                className={`day-result is-${entry.outcome}`}
              >
                <span className="day-result__emoji" aria-hidden="true">
                  {entry.emoji}
                </span>
                <span className="day-result__title">
                  {entry.url ? (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {entry.title}
                      <ExternalIcon size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    entry.title
                  )}
                  {entry.score !== null && entry.maxScore !== null && (
                    <small>
                      {formatNumber(entry.score)} /{' '}
                      {formatNumber(entry.maxScore)} punti
                    </small>
                  )}
                </span>
                <span className={`day-result__badge is-${entry.outcome}`}>
                  {entry.outcome === 'win' ? (
                    <CheckIcon size={13} aria-hidden="true" />
                  ) : (
                    <CloseIcon size={13} aria-hidden="true" />
                  )}
                  {entry.outcome === 'win' ? 'Vinto' : 'Perso'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}
