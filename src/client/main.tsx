import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import jingles from 'virtual:jingles'
import { DEFAULT_STATE } from '../shared/defaults'
import { dayStats, localDateKey, todayRecord } from '../shared/history'
import { DEFAULT_PALETTE } from '../shared/palettes'
import { isWinningScore } from '../shared/schema'
import type {
  Game,
  GameResult,
  Outcome,
  StorageMode,
  TournamentState,
} from '../shared/types'
import { AdminDrawer } from './components/AdminDrawer'
import { DiceCube } from './components/DiceCube'
import { DrawModal } from './components/DrawModal'
import { Games } from './components/Games'
import { Hero } from './components/Hero'
import {
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  DieIcon,
  MoonIcon,
  SlidersIcon,
  SparkleIcon,
  StarBurst,
  SunIcon,
  WarningIcon,
} from './components/Icons'
import { JingleGate } from './components/JingleGate'
import { Scoreboard } from './components/Scoreboard'
import {
  loadGithubSession,
  loadTournament,
  mutateGithubState,
  saveLocalState,
} from './storage'
import { applyTheme, loadTheme, type Theme } from './theme'
import './style.css'
import './hero.css'
import './art.css'
import './scoreboard.css'
import './games.css'
import './draw.css'
import './award.css'
import './admin.css'
import './admin-forms.css'
import './theme.css'

const JINGLES: string[] = jingles

type ToastKind = 'success' | 'error' | 'info'

type ToastMessage = {
  id: number
  kind: ToastKind
  message: string
}

function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="40" height="40" rx="11" fill="#17150f" />
      <rect
        x="8.5"
        y="8.5"
        width="23"
        height="23"
        rx="7"
        fill="#d5fb4a"
        stroke="#17150f"
        strokeWidth="2"
      />
      <circle cx="15" cy="15" r="2.15" fill="#17150f" />
      <circle cx="25" cy="15" r="2.15" fill="#17150f" />
      <circle cx="20" cy="20" r="2.15" fill="#17150f" />
      <circle cx="15" cy="25" r="2.15" fill="#17150f" />
      <circle cx="25" cy="25" r="2.15" fill="#17150f" />
    </svg>
  )
}

function LoadingScreen() {
  return (
    <>
      <div className="ambient" aria-hidden="true">
        <span className="ambient__blob ambient__blob--lime" />
        <span className="ambient__blob ambient__blob--coral" />
        <span className="ambient__blob ambient__blob--sky" />
      </div>
      <div className="loader" role="status" aria-live="polite">
        <div className="loader__stage">
          <div className="loader__shadow" aria-hidden="true" />
          <DiceCube face={5} size={92} className="loader__die" />
        </div>
        <span className="loader__brand">{DEFAULT_STATE.brand}</span>
        <span className="loader__text">Carico il torneo…</span>
      </div>
    </>
  )
}

function Header({
  brand,
  scrolled,
  onAdmin,
  theme,
  onToggleTheme,
}: {
  brand: string
  scrolled: boolean
  onAdmin: () => void
  theme: Theme
  onToggleTheme: () => void
}) {
  const dark = theme === 'dark'
  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="site-header__inner">
        <a className="brand" href="#top" aria-label={`${brand} — torna all'inizio`}>
          <span className="brand__mark">
            <BrandMark />
          </span>
          <span className="brand__name">{brand}</span>
        </a>

        <nav className="site-nav" aria-label="Navigazione principale">
          <a href="#top">Arena</a>
          <a href="#classifica">Classifica</a>
          <a href="#giochi">Giochi</a>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn-admin btn-theme"
            onClick={onToggleTheme}
            aria-label={
              dark
                ? 'Passa alla modalità chiara'
                : 'Passa alla modalità scura'
            }
            title={dark ? 'Modalità chiara' : 'Modalità scura'}
          >
            {dark ? (
              <SunIcon size={17} aria-hidden="true" />
            ) : (
              <MoonIcon size={17} aria-hidden="true" />
            )}
            <span className="btn-theme__label">
              {dark ? 'Chiaro' : 'Scuro'}
            </span>
          </button>
          <button type="button" className="btn-admin" onClick={onAdmin}>
            <SlidersIcon size={17} aria-hidden="true" />
            <span>Admin</span>
          </button>
        </div>
      </div>
    </header>
  )
}

function Ticker({ state }: { state: TournamentState }) {
  const today = todayRecord(state.history, localDateKey())
  const todayPoints = today ? dayStats(today).points : 0
  const items = [
    today && today.results.length > 0
      ? `${todayPoints} ${todayPoints === 1 ? 'punto' : 'punti'} oggi`
      : 'Il torneo di oggi ti aspetta',
    'Vinci o perdi',
    `Soglia ${state.winThreshold}%`,
    'Sfida settimanale',
    'Lo storico resta',
    'Lancia il dado',
  ]

  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {[0, 1].map((groupIndex) => (
          <div className="ticker__group" key={groupIndex}>
            {items.map((item, index) => (
              <span className="ticker__item" key={`${groupIndex}-${item}-${index}`}>
                <span>{item}</span>
                <SparkleIcon
                  size={16}
                  className={
                    index % 2 === 0 ? 'ticker__star is-lime' : 'ticker__star is-coral'
                  }
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function CtaBand({
  onDraw,
  startedToday,
}: {
  onDraw: () => void
  startedToday: boolean
}) {
  return (
    <section className="cta-wrap" aria-labelledby="cta-title">
      <div className="cta-panel">
        <StarBurst
          className="cta-panel__star cta-panel__star--one"
          size={86}
          aria-hidden="true"
        />
        <StarBurst
          className="cta-panel__star cta-panel__star--two"
          size={38}
          aria-hidden="true"
        />

        <div className="cta-panel__copy">
          <p className="eyebrow eyebrow--light">
            <span className="eyebrow__mark" aria-hidden="true" />
            La sfida di oggi
          </p>
          <h2 id="cta-title">
            Il dado è pronto. <span>E tu?</span>
          </h2>
          <p>
            Un clic, il jingle e parte il torneo. Vinci o perdi: il punteggio di
            oggi si scrive da solo.
          </p>
        </div>

        <button type="button" className="cta-draw" onClick={onDraw}>
          <span className="cta-draw__icon" aria-hidden="true">
            <DieIcon size={28} />
          </span>
          <span className="cta-draw__text">
            <strong>{startedToday ? 'Continua il torneo' : 'Inizia il torneo'}</strong>
            <small>
              {startedToday
                ? 'Lancia il dado per il prossimo gioco'
                : 'Jingle, dado e si parte'}
            </small>
          </span>
          <span className="cta-draw__arrow" aria-hidden="true">
            <ArrowRightIcon size={22} />
          </span>
        </button>
      </div>
    </section>
  )
}

function Footer({
  state,
  onAdmin,
}: {
  state: TournamentState
  onAdmin: () => void
}) {
  const year = new Date().getFullYear()
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <a className="brand brand--footer" href="#top">
            <span className="brand__mark">
              <BrandMark size={34} />
            </span>
            <span className="brand__name">{state.brand}</span>
          </a>
          {state.footerText && <p>{state.footerText}</p>}
        </div>

        <div className="site-footer__meta">
          <button type="button" className="footer-link" onClick={onAdmin}>
            <SlidersIcon size={15} aria-hidden="true" />
            Pannello admin
          </button>
          <span>
            © {year} {state.brand}
          </span>
        </div>
      </div>
    </footer>
  )
}

function Toast({
  toast,
  onClose,
}: {
  toast: ToastMessage
  onClose: () => void
}) {
  return (
    <div
      key={toast.id}
      className={`toast toast--${toast.kind}`}
      role={toast.kind === 'error' ? 'alert' : 'status'}
      aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}
    >
      <span className="toast__icon" aria-hidden="true">
        {toast.kind === 'success' ? (
          <CheckIcon size={17} />
        ) : toast.kind === 'error' ? (
          <WarningIcon size={17} />
        ) : (
          <SparkleIcon size={15} />
        )}
      </span>
      <p>{toast.message}</p>
      <button
        type="button"
        className="toast__close"
        onClick={onClose}
        aria-label="Chiudi notifica"
      >
        <CloseIcon size={15} />
      </button>
    </div>
  )
}

function App() {
  const [state, setState] = useState<TournamentState | null>(null)
  const [mode, setMode] = useState<StorageMode>('github')
  const [loadFallback, setLoadFallback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [drawOpen, setDrawOpen] = useState(false)
  const [drawAutoStart, setDrawAutoStart] = useState(true)
  const [jingleOpen, setJingleOpen] = useState(false)
  const [jingles, setJingles] = useState<string[]>(JINGLES)
  const [adminOpen, setAdminOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => loadTheme())
  const [previewPalette, setPreviewPalette] = useState<string | null>(null)
  const [githubConnected, setGithubConnected] = useState(() =>
    Boolean(loadGithubSession()),
  )
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const pushToast = useCallback((kind: ToastKind, message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToast({ id: Date.now(), kind, message })
    toastTimerRef.current = window.setTimeout(
      () => setToast(null),
      kind === 'error' ? 6500 : 4800,
    )
  }, [])

  const load = useCallback(async () => {
    const result = await loadTournament()
    setState(result.state)
    setMode(result.mode)
    setLoadFallback(result.fallback)
    setLoading(false)
    if (result.fallback) {
      pushToast(
        'error',
        'Non riesco a caricare i dati online. Mostro i valori predefiniti.',
      )
    }
  }, [pushToast])

  useEffect(() => {
    void load()
  }, [load])

  // Local dev/preview server lists public/jingle live; on GitHub Pages the
  // build-time list above is used.
  useEffect(() => {
    let cancelled = false
    fetch('./api/jingles', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then((response) => {
        const type = response.headers.get('content-type') ?? ''
        if (!response.ok || !type.includes('application/json')) return null
        return response.json() as Promise<{ jingles?: unknown }>
      })
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.jingles)) return
        const list = data.jingles.filter(
          (item): item is string => typeof item === 'string',
        )
        if (list.length > 0) setJingles(list)
      })
      .catch(() => {
        // Static hosting: keep the build-time jingle list.
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (state) {
      document.title = `${state.brand} — Sfida settimanale in solitaria`
    }
  }, [state])

  const activePalette = previewPalette ?? state?.palette ?? DEFAULT_PALETTE

  useEffect(() => {
    applyTheme(theme, activePalette)
  }, [theme, activePalette])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 14)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const openDraw = useCallback(() => {
    if (!state) return
    setAdminOpen(false)
    const today = todayRecord(state.history, localDateKey())
    const played = new Set((today?.results ?? []).map((entry) => entry.gameId))
    const remaining = state.games.filter((game) => !played.has(game.id)).length
    const firstToday = !today || today.results.length === 0
    if (jingles.length > 0 && remaining > 0 && firstToday) {
      setJingleOpen(true)
    } else {
      setDrawAutoStart(true)
      setDrawOpen(true)
    }
  }, [jingles, state])

  const handleJingleDone = useCallback((autoStart: boolean) => {
    setJingleOpen(false)
    setDrawAutoStart(autoStart)
    setDrawOpen(true)
  }, [])

  const openAdmin = useCallback(() => {
    setDrawOpen(false)
    setJingleOpen(false)
    setAdminOpen(true)
  }, [])

  const closeAdmin = useCallback(() => {
    setAdminOpen(false)
    setPreviewPalette(null)
  }, [])

  const handleShowScoreboard = useCallback(() => {
    setDrawOpen(false)
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => {
      document.getElementById('classifica')?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    }, 80)
  }, [])

  const handleSaved = useCallback(
    (saved: TournamentState, source: StorageMode) => {
      setState(saved)
      setLoadFallback(false)
      setPreviewPalette(null)
      pushToast(
        'success',
        source === 'local'
          ? 'Modifiche salvate nel sito.'
          : 'Modifiche pubblicate su GitHub. Pages si aggiorna entro 1–2 minuti.',
      )
    },
    [pushToast],
  )

  const handleGithubSessionChange = useCallback((connected: boolean) => {
    setGithubConnected(connected)
  }, [])

  const handleExternalState = useCallback((fresh: TournamentState) => {
    setState(fresh)
    setLoadFallback(false)
  }, [])

  const persistMutation = useCallback(
    async <T,>(
      mutate: (base: TournamentState) => {
        state: TournamentState
        value: T
      },
    ): Promise<{ state: TournamentState; value: T }> => {
      if (mode === 'local') {
        if (!state) throw new Error('Torneo non caricato.')
        const mutation = mutate(state)
        const saved = await saveLocalState(mutation.state)
        return { state: saved, value: mutation.value }
      }
      const config = loadGithubSession()
      if (!config) {
        throw new Error(
          'Apri il pannello Admin, accedi e salva il token GitHub per registrare i risultati.',
        )
      }
      return mutateGithubState(config, mutate)
    },
    [mode, state],
  )

  const handleRecordResult = useCallback(
    async (
      game: Game,
      outcomeInput: Outcome,
      score: number | null,
    ): Promise<GameResult> => {
      if (!state) throw new Error('Torneo non caricato.')
      const winThreshold = state.winThreshold
      let outcome: Outcome = outcomeInput
      let storedScore: number | null = null
      if (game.maxScore !== null) {
        if (
          score === null ||
          !Number.isInteger(score) ||
          score < 0 ||
          score > game.maxScore
        ) {
          throw new Error(
            `Inserisci un punteggio intero tra 0 e ${game.maxScore}.`,
          )
        }
        storedScore = score
        outcome = isWinningScore(score, game.maxScore, winThreshold)
          ? 'win'
          : 'lose'
      }
      const now = Date.now()
      // The change is applied on the latest data from GitHub, so a result
      // recorded elsewhere is never overwritten by an older page copy.
      const applyResult = (
        base: TournamentState,
      ): { state: TournamentState; value: GameResult } => {
        const todayKey = localDateKey()
        const day = base.history.find((entry) => entry.date === todayKey)
        if (day?.results.some((entry) => entry.gameId === game.id)) {
          throw new Error(`Hai già giocato «${game.title}» oggi.`)
        }
        const result: GameResult = {
          gameId: game.id,
          emoji: game.emoji,
          title: game.title,
          url: game.url,
          outcome,
          score: storedScore,
          maxScore: game.maxScore,
          at: now,
        }
        const history = day
          ? base.history.map((entry) =>
              entry.date === todayKey
                ? {
                    ...entry,
                    results: [...entry.results, result],
                    updatedAt: now,
                  }
                : entry,
            )
          : [
              ...base.history,
              { date: todayKey, results: [result], updatedAt: now },
            ]
        return {
          state: { ...base, updatedAt: now, history },
          value: result,
        }
      }
      const saved = await persistMutation(applyResult)
      setState(saved.state)
      setLoadFallback(false)
      return saved.value
    },
    [persistMutation, state],
  )

  const handleUndoResult = useCallback(
    async (at: number) => {
      if (!state) throw new Error('Torneo non caricato.')
      const now = Date.now()
      const applyUndo = (
        base: TournamentState,
      ): { state: TournamentState; value: undefined } => {
        const todayKey = localDateKey()
        const day = base.history.find((entry) => entry.date === todayKey)
        const last = day?.results[day.results.length - 1]
        if (!day || !last || last.at !== at) {
          throw new Error(
            'Puoi annullare solo l’ultimo risultato registrato oggi.',
          )
        }
        const remaining = day.results.slice(0, -1)
        const history =
          remaining.length > 0
            ? base.history.map((entry) =>
                entry.date === todayKey
                  ? { ...entry, results: remaining, updatedAt: now }
                  : entry,
              )
            : base.history.filter((entry) => entry.date !== todayKey)
        return {
          state: { ...base, updatedAt: now, history },
          value: undefined,
        }
      }
      const saved = await persistMutation(applyUndo)
      setState(saved.state)
      setLoadFallback(false)
    },
    [persistMutation, state],
  )

  if (loading || !state) {
    return <LoadingScreen />
  }

  const overlayOpen = drawOpen || adminOpen || jingleOpen
  const today = todayRecord(state.history, localDateKey())
  const startedToday = Boolean(today && today.results.length > 0)

  return (
    <>
      <div className="ambient" aria-hidden="true">
        <span className="ambient__blob ambient__blob--lime" />
        <span className="ambient__blob ambient__blob--coral" />
        <span className="ambient__blob ambient__blob--sky" />
      </div>
      <div className="dots-layer" aria-hidden="true" />

      <div className="site" {...(overlayOpen ? { inert: true } : {})}>
        <Header
          brand={state.brand}
          scrolled={scrolled}
          onAdmin={openAdmin}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main>
          {loadFallback && (
            <div className="load-banner" role="alert">
              <span>
                Non riesco a caricare i dati online. Stai vedendo i valori
                predefiniti.
              </span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  void load()
                }}
              >
                Riprova
              </button>
            </div>
          )}

          <Hero state={state} onDraw={openDraw} />
          <Ticker state={state} />
          <Scoreboard state={state} onDraw={openDraw} />
          <Games state={state} onDraw={openDraw} />
          <CtaBand onDraw={openDraw} startedToday={startedToday} />
        </main>

        <Footer state={state} onAdmin={openAdmin} />
      </div>

      {jingleOpen && jingles.length > 0 && (
        <JingleGate jingles={jingles} onDone={handleJingleDone} />
      )}

      {drawOpen && (
        <DrawModal
          games={state.games}
          winThreshold={state.winThreshold}
          today={today}
          canSave={mode === 'local' || githubConnected}
          autoStart={drawAutoStart}
          onClose={() => setDrawOpen(false)}
          onRecord={handleRecordResult}
          onUndo={handleUndoResult}
          onOpenAdmin={openAdmin}
          onShowScoreboard={handleShowScoreboard}
        />
      )}

      {adminOpen && (
        <AdminDrawer
          state={state}
          mode={mode}
          theme={theme}
          onToggleTheme={toggleTheme}
          onPreviewPalette={setPreviewPalette}
          onClose={closeAdmin}
          onSaved={handleSaved}
          onGithubSessionChange={handleGithubSessionChange}
          onExternalState={handleExternalState}
        />
      )}

      {toast && !adminOpen && (
        <Toast toast={toast} onClose={() => setToast(null)} />
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
