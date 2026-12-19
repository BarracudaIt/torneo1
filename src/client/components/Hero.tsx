import {
  dayStats,
  formatDayShort,
  getWeekSlots,
  localDateKey,
  todayRecord,
} from '../../shared/history'
import type { TournamentState } from '../../shared/types'
import { DiceCube } from './DiceCube'
import {
  ArrowDownIcon,
  ArrowRightIcon,
  CrownIcon,
  DieIcon,
  SparkleIcon,
  StarBurst,
} from './Icons'

type HeroProps = {
  state: TournamentState
  onDraw: () => void
}

export function Hero({ state, onDraw }: HeroProps) {
  const todayKey = localDateKey()
  const today = todayRecord(state.history, todayKey)
  const todayStats = today ? dayStats(today) : null
  const startedToday = Boolean(todayStats && todayStats.played > 0)
  const weekPoints = getWeekSlots(state.history, todayKey).reduce(
    (sum, slot) => sum + (slot.stats?.points ?? 0),
    0,
  )
  const totalDays = state.history.length
  const gamesWord = state.games.length === 1 ? 'gioco' : 'giochi'

  const lastDay = [...state.history].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0]
  const lastStats = lastDay ? dayStats(lastDay) : null

  const cardLabel = startedToday
    ? 'Punteggio di oggi'
    : lastDay
      ? 'Ultima sfida'
      : 'Sfida di oggi'
  const cardValue =
    startedToday && todayStats
      ? `${todayStats.points} pt · ${todayStats.played}/${state.games.length} ${gamesWord}`
      : lastDay && lastStats
        ? `${lastStats.points} pt · ${formatDayShort(lastDay.date)}`
        : 'In attesa del primo lancio'
  const hasScoreData = startedToday || Boolean(lastDay)

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero__copy">
        <div className="kicker hero-in hero-in--1">
          <span className="kicker__dot" aria-hidden="true" />
          <span>{state.heroKicker}</span>
        </div>

        <h1 className="hero__title hero-in hero-in--2" id="hero-title">
          <span className="hero__title-top">{state.heroTitleTop}</span>{' '}
          <span className="hero__title-accent">
            {state.heroTitleAccent}
            <SparkleIcon className="hero__spark" size={30} aria-hidden="true" />
          </span>
        </h1>

        <p className="hero__sub hero-in hero-in--3">{state.heroSubtitle}</p>

        <div className="hero__actions hero-in hero-in--4">
          <button
            type="button"
            className="btn-draw"
            onClick={onDraw}
            disabled={state.games.length === 0}
          >
            <span className="btn-draw__icon" aria-hidden="true">
              <DieIcon size={22} />
            </span>
            <span>{startedToday ? 'Continua il torneo' : 'Inizia il torneo'}</span>
            <ArrowRightIcon size={20} className="btn-draw__arrow" aria-hidden="true" />
          </button>
          <a className="btn-link" href="#giochi">
            Guarda i giochi
            <ArrowDownIcon size={18} aria-hidden="true" />
          </a>
        </div>

        <div className="hero__meta hero-in hero-in--5">
          <div className="hero__meta-item">
            <strong>{weekPoints}</strong>
            <span>punti settimana</span>
          </div>
          <div className="hero__meta-item">
            <strong>{totalDays}</strong>
            <span>giorni giocati</span>
          </div>
          <div className="hero__meta-item">
            <strong>{state.games.length}</strong>
            <span>{gamesWord} in gara</span>
          </div>
        </div>
      </div>

      <div className="hero__art hero-in hero-in--art" aria-hidden="true">
        <div className="art-blob" />
        <StarBurst className="art-star art-star--one" size={52} />
        <StarBurst className="art-star art-star--two" size={28} />

        <div className="art-stage">
          <div className="art-stage__glow" />
          <div className="art-ring art-ring--outer" />
          <div className="art-ring art-ring--inner" />

          <svg className="art-ring-text" viewBox="0 0 260 260">
            <defs>
              <path
                id="hero-arc"
                d="M130,130 m-100,0 a100,100 0 1,1 200,0 a100,100 0 1,1 -200,0"
              />
            </defs>
            <text>
              <textPath href="#hero-arc" startOffset="0">
                LANCIA IL DADO ✦ VINCI O PERDI ✦ FAI PUNTI ✦
              </textPath>
            </text>
          </svg>

          <div className="hero-die">
            <div className="hero-die__shadow" />
            <DiceCube face={5} size="var(--hero-die-size)" className="hero-die__cube" />
          </div>
        </div>

        <span className="art-chip art-chip--tournament">IN SOLITARIA</span>
        <span className="art-chip art-chip--points">VINCI O PERDI</span>
        <span className="art-chip art-chip--games">
          {state.games.length} {state.games.length === 1 ? 'GIOCO' : 'GIOCHI'}
        </span>

        <div className="art-leader">
          <span className="art-leader__icon">
            {hasScoreData ? <CrownIcon size={22} /> : <DieIcon size={22} />}
          </span>
          <div className="art-leader__copy">
            <span className="art-leader__label">{cardLabel}</span>
            <strong className="art-leader__name">{cardValue}</strong>
          </div>
        </div>
      </div>
    </section>
  )
}
