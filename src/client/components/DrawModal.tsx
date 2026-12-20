import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import { formatNumber } from '../../shared/history'
import {
  isWinningScore,
  pickRandomGame,
  randomDieFace,
  randomInt,
  winningScore,
} from '../../shared/schema'
import type { DayRecord, Game, GameResult, Outcome } from '../../shared/types'
import { openGameTab } from '../gameTab'
import { DiceCube } from './DiceCube'
import {
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  DieIcon,
  ExternalIcon,
  RefreshIcon,
  ShieldIcon,
  SparkleIcon,
} from './Icons'

type DrawModalProps = {
  games: Game[]
  winThreshold: number
  today: DayRecord | null
  canSave: boolean
  autoStart: boolean
  onClose: () => void
  onRecord: (
    game: Game,
    outcome: Outcome,
    score: number | null,
  ) => Promise<GameResult>
  onUndo: (at: number) => Promise<void>
  onOpenAdmin: () => void
  onShowScoreboard: () => void
}

type Phase = 'ready' | 'rolling' | 'result' | 'recorded' | 'summary'

type RecordedInfo = {
  game: Game
  outcome: Outcome
  score: number | null
  at: number
}

const CONFETTI_COLORS = [
  '#d5fb4a',
  '#ff7456',
  '#66c8ff',
  '#ffd45c',
  '#9a7bff',
  '#fffaf1',
  '#ff9fc4',
]

const ROLL_SCHEDULE = [
  0, 95, 190, 285, 380, 475, 570, 665, 760, 855, 950, 1045, 1140, 1235,
  1330, 1440, 1560, 1700, 1860, 2050, 2250,
]

function Confetti({ seed }: { seed: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 76 }, () => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.45,
        duration: 2.3 + Math.random() * 1.7,
        drift: (Math.random() - 0.5) * 280,
        rotate: (Math.random() - 0.5) * 900,
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]!,
        width: 7 + Math.random() * 8,
        height: 11 + Math.random() * 12,
        round: Math.random() > 0.72,
      })),
    [seed],
  )

  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((piece, index) => (
        <i
          key={`${seed}-${index}`}
          className={`confetti${piece.round ? ' is-round' : ''}`}
          style={
            {
              '--x': `${piece.left}vw`,
              '--delay': `${piece.delay}s`,
              '--dur': `${piece.duration}s`,
              '--drift': `${piece.drift}px`,
              '--rot': `${piece.rotate}deg`,
              '--color': piece.color,
              '--w': `${piece.width}px`,
              '--h': `${piece.height}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

function initialPhase(
  games: Game[],
  today: DayRecord | null,
  autoStart: boolean,
): Phase {
  const played = new Set((today?.results ?? []).map((result) => result.gameId))
  const remaining = games.filter((game) => !played.has(game.id))
  if (remaining.length > 0) return autoStart ? 'rolling' : 'ready'
  if ((today?.results.length ?? 0) > 0) return 'summary'
  return autoStart ? 'rolling' : 'ready'
}

export function DrawModal({
  games,
  winThreshold,
  today,
  canSave,
  autoStart,
  onClose,
  onRecord,
  onUndo,
  onOpenAdmin,
  onShowScoreboard,
}: DrawModalProps) {
  const [phase, setPhase] = useState<Phase>(() =>
    initialPhase(games, today, autoStart),
  )
  const [ticker, setTicker] = useState<Game | null>(games[0] ?? null)
  const [result, setResult] = useState<Game | null>(null)
  const [dieFace, setDieFace] = useState(1)
  const [spinKey, setSpinKey] = useState(0)
  const [round, setRound] = useState(0)
  const [reduceMotion, setReduceMotion] = useState(false)
  const [scoreInput, setScoreInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const [actionError, setActionError] = useState('')
  const [recorded, setRecorded] = useState<RecordedInfo | null>(null)
  const [confettiSeed, setConfettiSeed] = useState(0)

  const playedIds = useMemo(
    () => new Set((today?.results ?? []).map((entry) => entry.gameId)),
    [today],
  )
  const available = useMemo(
    () => games.filter((game) => !playedIds.has(game.id)),
    [games, playedIds],
  )
  const todayResults = today?.results ?? []
  const todayPoints = todayResults.filter(
    (entry) => entry.outcome === 'win',
  ).length

  const excludeRef = useRef<string | null>(null)
  const gamesRef = useRef(games)
  gamesRef.current = games
  const availableRef = useRef(available)
  availableRef.current = available
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const resultRef = useRef(result)
  resultRef.current = result
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const onRecordRef = useRef(onRecord)
  onRecordRef.current = onRecord
  const onUndoRef = useRef(onUndo)
  onUndoRef.current = onUndo
  const savingRef = useRef(false)
  const undoingRef = useRef(false)

  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<Element | null>(null)

  // Lock scrolling, focus the dialog, restore focus on close.
  useEffect(() => {
    previousFocusRef.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setReduceMotion(
      typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = previousOverflow
      const previous = previousFocusRef.current
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [])

  // Escape to close and a simple focus trap.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Run one roll whenever round changes (on mount and on "Lancia ancora").
  useEffect(() => {
    if (phaseRef.current !== 'rolling') return
    const pool = availableRef.current
    if (pool.length === 0) {
      if (gamesRef.current.length > 0) setPhase('summary')
      return
    }
    const picked = pickRandomGame(pool, excludeRef.current)
    if (!picked) return
    excludeRef.current = picked.id

    const face = randomDieFace()
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduce ? 900 : 2600
    const schedule = reduce ? [0, 280, 560, 760] : ROLL_SCHEDULE

    setResult(null)
    setDieFace(face)
    setSpinKey((value) => value + 1)
    setScoreInput('')
    setActionError('')
    setRecorded(null)

    const previewPool = pool.filter((game) => game.id !== picked.id)
    const previewSource = previewPool.length > 0 ? previewPool : pool
    const timers: number[] = []

    for (const delay of schedule) {
      if (delay >= duration) continue
      timers.push(
        window.setTimeout(() => {
          const preview = previewSource[randomInt(previewSource.length)]
          if (preview) setTicker(preview)
        }, delay),
      )
    }

    timers.push(
      window.setTimeout(() => {
        setTicker(picked)
        setResult(picked)
        setPhase('result')
      }, duration),
    )
    // Show the drawn game first; half a second later the game website opens
    // in a new tab. The delay still stays inside the click's user activation.
    if (picked.url) {
      timers.push(
        window.setTimeout(() => openGameTab(picked.url), duration + 500),
      )
    }

    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [round])

  function startNextRoll() {
    if (saving || undoing) return
    if (availableRef.current.length === 0) {
      setPhase('summary')
      return
    }
    excludeRef.current = resultRef.current?.id ?? excludeRef.current
    setActionError('')
    setRecorded(null)
    setPhase('rolling')
    setRound((value) => value + 1)
  }

  function goToSummary() {
    setActionError('')
    setPhase('summary')
  }

  function handleScoreChange(value: string) {
    setScoreInput(value)
    setActionError('')
  }

  async function handleRecord(outcome: Outcome, score: number | null) {
    const game = resultRef.current
    if (!game || savingRef.current || phaseRef.current !== 'result') return
    // A ref blocks a double click that would start two saves at the same time.
    savingRef.current = true
    setSaving(true)
    setActionError('')
    try {
      const saved = await onRecordRef.current(game, outcome, score)
      setRecorded({
        game,
        outcome: saved.outcome,
        score: saved.score,
        at: saved.at,
      })
      if (saved.outcome === 'win') setConfettiSeed((value) => value + 1)
      setPhase('recorded')
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Non riesco a registrare il risultato. Riprova.',
      )
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function handleScoreSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const game = resultRef.current
    if (!game || game.maxScore === null) return
    if (scoreInput.trim() === '') return
    const value = Number(scoreInput)
    if (
      !Number.isInteger(value) ||
      value < 0 ||
      value > game.maxScore
    ) {
      setActionError(
        `Inserisci un numero intero tra 0 e ${formatNumber(game.maxScore)}.`,
      )
      return
    }
    const outcome: Outcome = isWinningScore(
      value,
      game.maxScore,
      winThreshold,
    )
      ? 'win'
      : 'lose'
    void handleRecord(outcome, value)
  }

  async function handleUndo() {
    if (!recorded || undoingRef.current || savingRef.current) return
    undoingRef.current = true
    setUndoing(true)
    setActionError('')
    try {
      await onUndoRef.current(recorded.at)
      setRecorded(null)
      setScoreInput('')
      setPhase('result')
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Non riesco ad annullare il risultato. Riprova.',
      )
    } finally {
      undoingRef.current = false
      setUndoing(false)
    }
  }

  const empty = games.length === 0
  const hasMore = available.length > 0

  // Score form derived values.
  const maxScore = result?.maxScore ?? null
  const scoreValue = scoreInput.trim() === '' ? null : Number(scoreInput)
  const scoreValid =
    maxScore !== null &&
    scoreValue !== null &&
    Number.isInteger(scoreValue) &&
    scoreValue >= 0 &&
    scoreValue <= maxScore
  const previewWin =
    scoreValid && maxScore !== null
      ? isWinningScore(scoreValue, maxScore, winThreshold)
      : null
  const requiredScore =
    maxScore !== null ? winningScore(maxScore, winThreshold) : 0

  // Summary derived values.
  const summaryWins = todayResults.filter(
    (entry) => entry.outcome === 'win',
  ).length
  const summaryLosses = todayResults.length - summaryWins

  const phaseLabel =
    phase === 'ready'
      ? 'Pronto a lanciare'
      : phase === 'rolling'
        ? 'Lancio in corso'
        : phase === 'result'
          ? 'Il dado ha parlato'
          : phase === 'recorded'
            ? 'Risultato registrato'
            : 'Punteggio di oggi'

  return (
    <div className="modal-root draw-root">
      <div className="modal-backdrop" onClick={onClose} aria-hidden="true" />
      <section
        ref={dialogRef}
        className={`draw-modal is-${phase}`}
        role="dialog"
        aria-modal="true"
        aria-label="Lancio del dado"
      >
        <header className="draw-modal__bar">
          <div className="draw-modal__label">
            <span
              className={`live-dot${phase === 'rolling' ? ' is-pulsing' : ''}`}
              aria-hidden="true"
            />
            <span>{phaseLabel}</span>
          </div>
          <div className="draw-modal__bar-right">
            {todayResults.length > 0 && (
              <span className="draw-today-chip">
                Oggi <strong>{todayPoints}</strong> pt
              </span>
            )}
            <button
              ref={closeRef}
              type="button"
              className="icon-btn icon-btn--cream"
              onClick={onClose}
              aria-label="Chiudi il lancio del dado"
            >
              <CloseIcon size={20} />
            </button>
          </div>
        </header>

        {empty ? (
          <div className="draw-empty">
            <span className="draw-empty__emoji" aria-hidden="true">
              🎲
            </span>
            <h2>Il tabellone è vuoto</h2>
            <p>
              Aggiungi almeno un gioco dal pannello admin per lanciare il dado.
            </p>
            <button type="button" className="btn btn-dark" onClick={onClose}>
              Chiudi
            </button>
          </div>
        ) : phase === 'summary' ? (
          <>
            <div className="summary-stage">
              <div className="summary-stage__topline" aria-hidden="true">
                <span>Punteggio di oggi</span>
                <span>
                  {summaryWins + summaryLosses}{' '}
                  {summaryWins + summaryLosses === 1
                    ? 'gioco registrato'
                    : 'giochi registrati'}
                </span>
              </div>
              <span className="summary-stage__eyebrow">
                <SparkleIcon size={14} aria-hidden="true" />
                {hasMore
                  ? 'Bilancio parziale'
                  : 'Torneo di oggi completato'}
              </span>
              <div className="summary-stage__score" key={todayPoints}>
                <strong>{todayPoints}</strong>
                <span>{todayPoints === 1 ? 'punto' : 'punti'}</span>
              </div>
              <p className="summary-stage__sub">
                {summaryWins} {summaryWins === 1 ? 'vittoria' : 'vittorie'} ·{' '}
                {summaryLosses}{' '}
                {summaryLosses === 1 ? 'sconfitta' : 'sconfitte'} in{' '}
                {todayResults.length}{' '}
                {todayResults.length === 1 ? 'gioco' : 'giochi'}
                {hasMore
                  ? ` · ${available.length} ancora da giocare`
                  : ''}
              </p>

              {todayResults.length > 0 && (
                <ul className="summary-breakdown">
                  {todayResults.map((entry, index) => (
                    <li
                      key={`${entry.gameId}-${entry.at}-${index}`}
                      className={`summary-item is-${entry.outcome}`}
                    >
                      <span className="summary-item__emoji" aria-hidden="true">
                        {entry.emoji}
                      </span>
                      <span className="summary-item__copy">
                        <strong>{entry.title}</strong>
                        {entry.score !== null && entry.maxScore !== null && (
                          <small>
                            {formatNumber(entry.score)} /{' '}
                            {formatNumber(entry.maxScore)} punti
                          </small>
                        )}
                      </span>
                      <span
                        className={`summary-item__outcome is-${entry.outcome}`}
                      >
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
              )}

              <p className="summary-stage__saved">
                I risultati sono già salvati nello storico di oggi.
              </p>
            </div>

            <footer className="draw-actions">
              {hasMore && (
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={startNextRoll}
                >
                  <RefreshIcon size={18} aria-hidden="true" />
                  Continua il torneo
                </button>
              )}
              <button
                type="button"
                className="btn btn-line"
                onClick={onShowScoreboard}
              >
                Vedi la classifica
                <ArrowRightIcon size={18} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-line" onClick={onClose}>
                Chiudi
              </button>
            </footer>
          </>
        ) : (
          <>
            <div className="draw-stage">
              <div className="draw-stage__glow" aria-hidden="true" />
              <div className="draw-stage__topline" aria-hidden="true">
                <span>Sfida in solitaria</span>
                <span>Dado ufficiale</span>
              </div>

              <div className="draw-die-wrap">
                <div className="draw-die-orbit" aria-hidden="true" />
                <div className="draw-die-shadow" aria-hidden="true" />
                <DiceCube
                  face={dieFace}
                  rolling={phase === 'rolling'}
                  spinKey={spinKey}
                  size="var(--draw-die-size)"
                  className="draw-die"
                />
              </div>

              <div className="draw-feed">
                {phase === 'ready' ? (
                  <div className="draw-ready">
                    <span className="draw-ticker__hint">Dado pronto</span>
                    <button
                      type="button"
                      className="btn-draw draw-ready__btn"
                      onClick={startNextRoll}
                    >
                      <span className="btn-draw__icon" aria-hidden="true">
                        <DieIcon size={22} />
                      </span>
                      <span>Lancia il dado</span>
                      <ArrowRightIcon
                        size={20}
                        className="btn-draw__arrow"
                        aria-hidden="true"
                      />
                    </button>
                    <span className="draw-ready__note">
                      Il gioco si aprirà da solo in una nuova scheda.
                    </span>
                  </div>
                ) : phase === 'rolling' ? (
                  <div className="draw-ticker">
                    <span className="draw-ticker__hint">Mescolo i giochi…</span>
                    <div
                      className="draw-ticker__name"
                      key={ticker?.id ?? 'none'}
                    >
                      <span aria-hidden="true">{ticker?.emoji ?? '🎲'}</span>
                      <span>{ticker?.title ?? '…'}</span>
                    </div>
                  </div>
                ) : result ? (
                  <div className="draw-result" key={`${result.id}-${round}`}>
                    <span className="draw-result__eyebrow">
                      <SparkleIcon size={14} aria-hidden="true" />
                      È uscito
                    </span>
                    <div className="draw-result__title-row">
                      <span className="draw-result__emoji" aria-hidden="true">
                        {result.emoji}
                      </span>
                      <h2>{result.title}</h2>
                    </div>
                    <div className="draw-result__meta">
                      {result.maxScore !== null ? (
                        <span className="draw-result__badge">
                          Max {formatNumber(result.maxScore)} punti
                        </span>
                      ) : (
                        <span className="draw-result__badge">
                          Vinci o perdi
                        </span>
                      )}
                      <span className="draw-result__sep" aria-hidden="true">
                        ✦
                      </span>
                      <span className="draw-result__note">
                        {result.url
                          ? 'Il sito del gioco si apre in una nuova scheda.'
                          : 'Link del gioco non impostato.'}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <p className="sr-only" role="status" aria-live="polite">
                {phase === 'result' && result
                  ? `Il dado ha scelto ${result.title}.`
                  : ''}
              </p>
            </div>

            {phase === 'result' && result && (
              <div className="result-box">
                <div className="result-box__head">
                  <span className="result-box__title">Com&apos;è andata?</span>
                  {maxScore !== null ? (
                    <span className="result-box__rule">
                      Vinci con almeno{' '}
                      <strong>{formatNumber(requiredScore)}</strong> punti (
                      {winThreshold}% di {formatNumber(maxScore)})
                    </span>
                  ) : (
                    <span className="result-box__rule">
                      Una vittoria vale <strong>1 punto</strong>.
                    </span>
                  )}
                </div>

                {!canSave ? (
                  <div className="result-lock">
                    <ShieldIcon size={18} aria-hidden="true" />
                    <p>
                      Per registrare il risultato apri il pannello Admin,
                      accedi e salva il token GitHub.
                    </p>
                    <button
                      type="button"
                      className="btn btn-dark"
                      onClick={onOpenAdmin}
                    >
                      Apri Admin
                    </button>
                  </div>
                ) : maxScore !== null ? (
                  <form
                    className="result-box__form"
                    onSubmit={handleScoreSubmit}
                  >
                    <div className="score-row">
                      <label className="field field--grow">
                        <span className="field__label">
                          Il tuo punteggio (da 0 a {formatNumber(maxScore)})
                        </span>
                        <input
                          className="input score-input"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={maxScore}
                          step={1}
                          placeholder="Scrivi il punteggio ottenuto"
                          value={scoreInput}
                          onChange={(event) =>
                            handleScoreChange(event.target.value)
                          }
                          disabled={saving}
                        />
                      </label>
                      <span
                        className={`outcome-pill${
                          previewWin === true
                            ? ' is-win'
                            : previewWin === false
                              ? ' is-lose'
                              : ''
                        }`}
                        aria-live="polite"
                      >
                        {previewWin === true
                          ? 'Vittoria'
                          : previewWin === false
                            ? 'Sconfitta'
                            : 'In attesa'}
                      </span>
                    </div>
                    {scoreInput.trim() !== '' && !scoreValid && (
                      <p className="result-box__hint is-error">
                        Inserisci un numero intero tra 0 e{' '}
                        {formatNumber(maxScore)}.
                      </p>
                    )}
                    {scoreValid && previewWin === true && (
                      <p className="result-box__hint is-win">
                        Hai superato la soglia: il risultato sarà una vittoria.
                      </p>
                    )}
                    {scoreValid && previewWin === false && (
                      <p className="result-box__hint">
                        Sotto {formatNumber(requiredScore)} punti il risultato
                        sarà una sconfitta.
                      </p>
                    )}
                    <div className="result-box__actions">
                      <button
                        type="submit"
                        className="btn btn-dark"
                        disabled={!scoreValid || saving}
                      >
                        {saving ? (
                          <>
                            <span className="mini-spinner mini-spinner--light" />
                            Registro…
                          </>
                        ) : (
                          <>
                            Registra risultato
                            <ArrowRightIcon size={18} aria-hidden="true" />
                          </>
                        )}
                      </button>
                      {result.url && (
                        <a
                          className="btn btn-line"
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Apri il gioco
                          <ExternalIcon size={16} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="result-box__form">
                    <div className="outcome-choices">
                      <button
                        type="button"
                        className="outcome-btn outcome-btn--win"
                        onClick={() => void handleRecord('win', null)}
                        disabled={saving}
                      >
                        <span className="outcome-btn__icon" aria-hidden="true">
                          {saving ? (
                            <span className="mini-spinner" />
                          ) : (
                            <CheckIcon size={20} />
                          )}
                        </span>
                        <span className="outcome-btn__copy">
                          <strong>Ho vinto</strong>
                          <small>+1 punto</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="outcome-btn outcome-btn--lose"
                        onClick={() => void handleRecord('lose', null)}
                        disabled={saving}
                      >
                        <span className="outcome-btn__icon" aria-hidden="true">
                          <CloseIcon size={20} />
                        </span>
                        <span className="outcome-btn__copy">
                          <strong>Ho perso</strong>
                          <small>0 punti</small>
                        </span>
                      </button>
                    </div>
                    {result.url && (
                      <div className="result-box__actions">
                        <a
                          className="btn btn-line"
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Apri il gioco
                          <ExternalIcon size={16} aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {actionError && (
                  <p className="result-box__error" role="alert">
                    {actionError}
                  </p>
                )}

                {todayResults.length > 0 && (
                  <div className="result-box__foot">
                    <button
                      type="button"
                      className="text-btn"
                      onClick={goToSummary}
                      disabled={saving}
                    >
                      Concludi e vedi il punteggio
                    </button>
                  </div>
                )}
              </div>
            )}

            {phase === 'recorded' && recorded && (
              <div
                className={`result-box result-box--recorded is-${recorded.outcome}`}
                key={recorded.at}
              >
                <div className="recorded">
                  <span className="recorded__badge">
                    {recorded.outcome === 'win' ? (
                      <>
                        <SparkleIcon size={14} aria-hidden="true" /> Vittoria!
                      </>
                    ) : (
                      'Sconfitta'
                    )}
                  </span>
                  <strong className="recorded__points">
                    {recorded.outcome === 'win' ? '+1 punto' : '0 punti'}
                  </strong>
                  {recorded.score !== null &&
                    recorded.game.maxScore !== null && (
                      <p className="recorded__detail">
                        Punteggio registrato: {formatNumber(recorded.score)} su{' '}
                        {formatNumber(recorded.game.maxScore)} · soglia{' '}
                        {formatNumber(
                          winningScore(
                            recorded.game.maxScore,
                            winThreshold,
                          ),
                        )}{' '}
                        ({winThreshold}%)
                      </p>
                    )}
                  <p className="recorded__today">
                    Oggi: <strong>{todayPoints}</strong>{' '}
                    {todayPoints === 1 ? 'punto' : 'punti'} in{' '}
                    {todayResults.length}{' '}
                    {todayResults.length === 1 ? 'gioco' : 'giochi'}.
                  </p>
                </div>

                {actionError && (
                  <p className="result-box__error" role="alert">
                    {actionError}
                  </p>
                )}

                <div className="result-box__actions">
                  {hasMore ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-dark"
                        onClick={startNextRoll}
                        disabled={saving || undoing}
                      >
                        <RefreshIcon size={18} aria-hidden="true" />
                        Lancia ancora
                      </button>
                      <button
                        type="button"
                        className="btn btn-line"
                        onClick={goToSummary}
                        disabled={undoing}
                      >
                        Concludi e vedi il punteggio
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-dark"
                      onClick={goToSummary}
                      disabled={undoing}
                    >
                      Vedi il punteggio finale
                      <ArrowRightIcon size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="recorded__foot">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => void handleUndo()}
                    disabled={undoing || saving}
                  >
                    {undoing ? 'Annullo…' : 'Annulla ultimo risultato'}
                  </button>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={onClose}
                    disabled={undoing || saving}
                  >
                    Chiudi
                  </button>
                </div>
              </div>
            )}

            {phase === 'rolling' && (
              <p className="draw-modal__foot">
                Il destino sta scegliendo tra {available.length}{' '}
                {available.length === 1 ? 'gioco' : 'giochi'}…
              </p>
            )}

            {phase === 'ready' && (
              <p className="draw-modal__foot">
                Premi «Lancia il dado»: appena esce il gioco, il suo sito si
                apre in una nuova scheda.
              </p>
            )}
          </>
        )}
      </section>

      {phase === 'recorded' && recorded?.outcome === 'win' && !reduceMotion && (
        <Confetti seed={confettiSeed} />
      )}
    </div>
  )
}
