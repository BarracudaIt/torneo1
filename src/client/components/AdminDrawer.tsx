import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  dayStats,
  formatDayLong,
  formatNumber,
} from '../../shared/history'
import {
  LIMITS,
  URL_PATTERN,
  createId,
  validateTournament,
  winningScore,
} from '../../shared/schema'
import { PALETTES } from '../../shared/palettes'
import type { Theme } from '../theme'
import type {
  Game,
  GithubConfig,
  StorageMode,
  TournamentState,
} from '../../shared/types'
import {
  checkAdminCredentials,
  clearGithubSession,
  guessGithubConfig,
  isAdminLoggedIn,
  loadGithubSession,
  refreshGithubState,
  saveGithubState,
  saveLocalState,
  setAdminLoggedIn,
  storeGithubSession,
  verifyGithubConfig,
} from '../storage'
import { gameTone } from '../ui'
import {
  ArrowDownSmallIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  ExternalIcon,
  EyeIcon,
  EyeOffIcon,
  GamepadIcon,
  HistoryIcon,
  PaletteIcon,
  PlusIcon,
  ShieldIcon,
  SlidersIcon,
  TrashIcon,
  WarningIcon,
} from './Icons'

type AdminDrawerProps = {
  state: TournamentState
  mode: StorageMode
  theme: Theme
  onToggleTheme: () => void
  onPreviewPalette: (palette: string | null) => void
  onClose: () => void
  onSaved: (state: TournamentState, mode: StorageMode) => void
  onGithubSessionChange: (connected: boolean) => void
  onExternalState: (state: TournamentState) => void
}

type TabId = 'general' | 'colors' | 'games' | 'history'

type ConfirmState =
  | { kind: 'close' }
  | { kind: 'discard' }
  | { kind: 'delete-game'; id: string; title: string }
  | { kind: 'delete-day'; date: string }

const TABS: { id: TabId; label: string; icon: typeof SlidersIcon }[] = [
  { id: 'general', label: 'Generale', icon: SlidersIcon },
  { id: 'colors', label: 'Colori', icon: PaletteIcon },
  { id: 'games', label: 'Giochi', icon: GamepadIcon },
  { id: 'history', label: 'Storico', icon: HistoryIcon },
]

function formatUpdatedAt(timestamp: number): string {
  if (!timestamp || timestamp <= 0) return 'mai'
  try {
    return new Intl.DateTimeFormat('it-IT', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(timestamp))
  } catch {
    return new Date(timestamp).toLocaleString('it-IT')
  }
}

export function AdminDrawer({
  state,
  mode,
  theme,
  onToggleTheme,
  onPreviewPalette,
  onClose,
  onSaved,
  onGithubSessionChange,
  onExternalState,
}: AdminDrawerProps) {
  const [baseline, setBaseline] = useState<TournamentState>(() =>
    structuredClone(state),
  )
  const [draft, setDraft] = useState<TournamentState>(() =>
    structuredClone(state),
  )
  const [tab, setTab] = useState<TabId>('general')
  const [expandedGame, setExpandedGame] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)

  const guessed = useMemo(() => guessGithubConfig(), [])
  const [config, setConfig] = useState<GithubConfig | null>(() =>
    mode === 'github' ? loadGithubSession() : null,
  )
  const [form, setForm] = useState(() => {
    const session = mode === 'github' ? loadGithubSession() : null
    return {
      repo: session?.repo ?? guessed.repo,
      branch: session?.branch ?? guessed.branch,
      token: '',
    }
  })
  const [showToken, setShowToken] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState('')

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)

  // Account login: fixed credentials, session saved in this browser.
  const [loggedIn, setLoggedIn] = useState<boolean>(() => isAdminLoggedIn())
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [editingToken, setEditingToken] = useState(false)

  const drawerRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const confirmBoxRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<Element | null>(null)
  const confirmRef = useRef<ConfirmState | null>(null)
  confirmRef.current = confirm
  const requestCloseRef = useRef<() => void>(() => undefined)
  const savedTimerRef = useRef<number | null>(null)
  const flashTimerRef = useRef<number | null>(null)
  const baselineRef = useRef(baseline)
  baselineRef.current = baseline
  const draftRef = useRef(draft)
  draftRef.current = draft
  const refreshedRef = useRef('')
  const previewPaletteRef = useRef(onPreviewPalette)
  previewPaletteRef.current = onPreviewPalette

  const editable = mode === 'local' || Boolean(config)
  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(baseline),
    [draft, baseline],
  )
  const validation = useMemo(() => validateTournament(draft), [draft])
  const sortedHistory = useMemo(
    () => [...draft.history].sort((a, b) => b.date.localeCompare(a.date)),
    [draft.history],
  )

  // Clear the live colour preview when the drawer unmounts.
  useEffect(() => () => previewPaletteRef.current(null), [])

  useEffect(() => {
    onGithubSessionChange(Boolean(loadGithubSession()))
  }, [onGithubSessionChange])

  // When the panel opens on GitHub Pages, align the data with the latest
  // public/data.json in the repository: the published copy can lag 1–2 minutes
  // behind after a save. Unsaved edits are never touched.
  useEffect(() => {
    if (mode !== 'github' || !config || !loggedIn) return
    const key = `${config.repo}|${config.branch}|${config.token}`
    if (refreshedRef.current === key) return
    refreshedRef.current = key
    let cancelled = false
    void refreshGithubState(config)
      .then((fresh) => {
        if (cancelled) return
        const before = baselineRef.current
        if (JSON.stringify(fresh) === JSON.stringify(before)) return
        if (JSON.stringify(draftRef.current) !== JSON.stringify(before)) return
        setBaseline(fresh)
        setDraft(structuredClone(fresh))
        onExternalState(fresh)
      })
      .catch(() => {
        // The save button will show the error if the token is no longer valid.
      })
    return () => {
      cancelled = true
    }
  }, [config, loggedIn, mode, onExternalState])

  // Lock page scrolling, focus the drawer, restore focus on unmount.
  useEffect(() => {
    previousFocusRef.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40)
    return () => {
      window.clearTimeout(focusTimer)
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
      document.body.style.overflow = previousOverflow
      const previous = previousFocusRef.current
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [])

  function requestClose() {
    if (saving) return
    if (dirty && editable) {
      setConfirm({ kind: 'close' })
      return
    }
    onClose()
  }
  requestCloseRef.current = requestClose

  // Escape and focus trap for the drawer and its confirm dialog.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const activeConfirm = confirmRef.current
      if (event.key === 'Escape') {
        event.preventDefault()
        if (activeConfirm) {
          setConfirm(null)
        } else {
          requestCloseRef.current()
        }
        return
      }
      if (event.key !== 'Tab') return
      const container = activeConfirm ? confirmBoxRef.current : drawerRef.current
      if (!container) return
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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

  function touch() {
    setSaveError('')
    setSaveNotice('')
    setJustSaved(false)
  }

  function updateField<K extends keyof TournamentState>(
    key: K,
    value: TournamentState[K],
  ) {
    touch()
    setDraft((previous): TournamentState => ({ ...previous, [key]: value }))
  }

  function updateGame(id: string, patch: Partial<Game>) {
    touch()
    setDraft((previous) => ({
      ...previous,
      games: previous.games.map((game) =>
        game.id === id ? { ...game, ...patch } : game,
      ),
    }))
  }

  function addGame() {
    if (draft.games.length >= LIMITS.maxGames) return
    const id = createId('g')
    const newGame: Game = {
      id,
      emoji: '🎮',
      title: 'Nuovo gioco',
      url: '',
      maxScore: null,
    }
    touch()
    setDraft((previous) => ({ ...previous, games: [...previous.games, newGame] }))
    setExpandedGame(id)
    setFlashId(id)
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    flashTimerRef.current = window.setTimeout(() => setFlashId(null), 1400)
    window.setTimeout(() => {
      const input = document.getElementById(
        `game-title-${id}`,
      ) as HTMLInputElement | null
      input?.focus()
      input?.select()
    }, 140)
  }

  function moveGame(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= draft.games.length) return
    touch()
    setDraft((previous) => {
      const games = [...previous.games]
      const current = games[index]
      const other = games[target]
      if (!current || !other) return previous
      games[index] = other
      games[target] = current
      return { ...previous, games }
    })
  }

  function discardChanges() {
    setDraft(structuredClone(baseline))
    setExpandedGame(null)
    setSaveError('')
    setSaveNotice('')
    setJustSaved(false)
    setConfirm(null)
    onPreviewPalette(null)
  }

  function handleConfirm() {
    if (!confirm) return
    if (confirm.kind === 'close') {
      setConfirm(null)
      onClose()
    } else if (confirm.kind === 'discard') {
      discardChanges()
    } else if (confirm.kind === 'delete-game') {
      touch()
      setDraft((previous) => ({
        ...previous,
        games: previous.games.filter((game) => game.id !== confirm.id),
      }))
      if (expandedGame === confirm.id) setExpandedGame(null)
      setConfirm(null)
    } else if (confirm.kind === 'delete-day') {
      touch()
      setDraft((previous) => ({
        ...previous,
        history: previous.history.filter((day) => day.date !== confirm.date),
      }))
      setConfirm(null)
    }
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!checkAdminCredentials(loginForm.username, loginForm.password)) {
      setLoginError('Nome utente o password non corretti.')
      return
    }
    setAdminLoggedIn(true)
    setLoggedIn(true)
    setLoginError('')
    setLoginForm({ username: '', password: '' })
    setShowPassword(false)
  }

  function handleLogout() {
    if (saving) return
    setAdminLoggedIn(false)
    setLoggedIn(false)
    setEditingToken(false)
    setLoginForm({ username: '', password: '' })
    setShowPassword(false)
    setLoginError('')
    setConnectError('')
    setConfirm(null)
    // Discard unsaved edits so the next login starts from saved data.
    setDraft(structuredClone(baseline))
    setExpandedGame(null)
    setSaveError('')
    setSaveNotice('')
    setJustSaved(false)
    onPreviewPalette(null)
  }

  function startEditToken() {
    if (saving) return
    setForm({
      repo: config?.repo ?? guessed.repo,
      branch: config?.branch ?? guessed.branch ?? 'main',
      token: '',
    })
    setShowToken(false)
    setConnectError('')
    setEditingToken(true)
  }

  function cancelEditToken() {
    setEditingToken(false)
    setConnectError('')
    setShowToken(false)
    setForm({
      repo: config?.repo ?? guessed.repo,
      branch: config?.branch ?? guessed.branch ?? 'main',
      token: '',
    })
  }

  async function handleConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (connecting) return
    setConnecting(true)
    setConnectError('')
    try {
      const verified = await verifyGithubConfig(form)
      storeGithubSession(verified)
      setConfig(verified)
      setEditingToken(false)
      setForm({
        repo: verified.repo,
        branch: verified.branch,
        token: '',
      })
      setShowToken(false)
      refreshedRef.current = ''
      onGithubSessionChange(true)
    } catch (error) {
      setConnectError(
        error instanceof Error
          ? error.message
          : 'Connessione a GitHub non riuscita. Riprova.',
      )
    } finally {
      setConnecting(false)
    }
  }

  function handleDisconnect() {
    if (saving) return
    const previousRepo = config?.repo ?? form.repo
    const previousBranch = config?.branch ?? form.branch
    clearGithubSession()
    setConfig(null)
    setEditingToken(false)
    refreshedRef.current = ''
    setForm({
      repo: guessed.repo || previousRepo,
      branch: guessed.branch || previousBranch || 'main',
      token: '',
    })
    setConnectError('')
    setShowToken(false)
    onGithubSessionChange(false)
  }

  function choosePalette(id: string) {
    touch()
    setDraft((previous) => ({ ...previous, palette: id }))
    onPreviewPalette(id)
  }

  async function handleSave() {
    if (!editable || saving || !dirty) return
    if (!validation.ok) {
      setSaveError(validation.error)
      return
    }
    setSaving(true)
    setSaveError('')
    setSaveNotice('')
    setJustSaved(false)
    try {
      const payload: TournamentState = {
        ...validation.state,
        updatedAt: Date.now(),
      }
      let saved: TournamentState
      if (mode === 'local') {
        saved = await saveLocalState(payload)
      } else {
        if (!config) throw new Error('Collega GitHub per pubblicare le modifiche.')
        saved = await saveGithubState(config, payload, {
          expectedUpdatedAt: baseline.updatedAt,
        })
      }
      setBaseline(saved)
      setDraft(structuredClone(saved))
      setSaveNotice(
        mode === 'local'
          ? 'Salvato in public/data.json.'
          : 'Commit inviato. GitHub Pages si aggiorna entro 1–2 minuti.',
      )
      setJustSaved(true)
      onSaved(saved, mode)
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
      savedTimerRef.current = window.setTimeout(() => setJustSaved(false), 2600)
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Salvataggio non riuscito. Riprova.',
      )
    } finally {
      setSaving(false)
    }
  }

  const statusPill = !loggedIn ? (
    <span className="admin-status">
      <span className="admin-status__dot" aria-hidden="true" />
      Accesso richiesto
    </span>
  ) : mode === 'local' ? (
      <span className="admin-status admin-status--local">
        <span className="admin-status__dot" aria-hidden="true" />
        Server locale
      </span>
    ) : config ? (
      <span className="admin-status admin-status--github">
        <span className="admin-status__dot" aria-hidden="true" />
        GitHub connesso
      </span>
    ) : (
      <span className="admin-status">
        <span className="admin-status__dot" aria-hidden="true" />
        Accesso GitHub
      </span>
    )

  let confirmTitle = ''
  let confirmText = ''
  let confirmAction = 'Conferma'
  let confirmCancel = 'Annulla'
  let confirmDanger = false
  if (confirm?.kind === 'close') {
    confirmTitle = 'Uscire senza salvare?'
    confirmText = 'Le modifiche non pubblicate andranno perse.'
    confirmAction = 'Esci senza salvare'
    confirmCancel = 'Continua a modificare'
    confirmDanger = true
  } else if (confirm?.kind === 'discard') {
    confirmTitle = 'Scartare le modifiche?'
    confirmText = 'Il pannello torna ai dati dell’ultimo salvataggio.'
    confirmAction = 'Scarta modifiche'
    confirmCancel = 'Continua a modificare'
    confirmDanger = true
  } else if (confirm?.kind === 'delete-game') {
    confirmTitle = `Rimuovere «${confirm.title}»?`
    confirmText =
      'Il gioco sparisce dalla lista e il dado non potrà più estrarlo. I risultati già registrati restano nello storico.'
    confirmAction = 'Rimuovi gioco'
    confirmCancel = 'Tieni il gioco'
    confirmDanger = true
  } else if (confirm?.kind === 'delete-day') {
    confirmTitle = `Eliminare la giornata di ${formatDayLong(confirm.date)}?`
    confirmText =
      'I risultati di quella giornata saranno rimossi dallo storico quando salvi. Le altre giornate restano intatte.'
    confirmAction = 'Elimina giornata'
    confirmCancel = 'Tieni la giornata'
    confirmDanger = true
  }

  return (
    <div className="admin-root">
      <div
        className="modal-backdrop admin-backdrop"
        onClick={requestClose}
        aria-hidden="true"
      />

      <div
        ref={drawerRef}
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-title"
      >
        <header className="admin-head">
          <div className="admin-head__title">
            <span className="admin-head__icon" aria-hidden="true">
              <SlidersIcon size={20} />
            </span>
            <div>
              <p className="admin-head__eyebrow">Area riservata</p>
              <h2 id="admin-title">Pannello admin</h2>
            </div>
          </div>
          <div className="admin-head__right">
            {loggedIn && (
              <button
                type="button"
                className="text-btn admin-logout"
                onClick={handleLogout}
                disabled={saving}
                title="Esci dall’account admin"
              >
                Esci
              </button>
            )}
            {statusPill}
            <button
              ref={closeRef}
              type="button"
              className="icon-btn icon-btn--cream"
              onClick={requestClose}
              aria-label="Chiudi pannello admin"
            >
              <CloseIcon size={20} />
            </button>
          </div>
        </header>

        {mode === 'local' && (
          <div className="admin-local-note">
            <span className="admin-local-note__icon" aria-hidden="true">
              <CheckIcon size={15} />
            </span>
            <p>
              <strong>Anteprima locale.</strong> Le modifiche vengono salvate dal
              server in <code>public/data.json</code>: restano online nel sito e
              non solo in questo browser.
            </p>
          </div>
        )}

        {!loggedIn ? (
          <div className="admin-scroll">
            <form className="connect login" onSubmit={handleLogin}>
              <div className="connect__intro">
                <span className="connect__badge">
                  <ShieldIcon size={16} aria-hidden="true" />
                  Area riservata
                </span>
                <h3>Accedi al pannello</h3>
                <p>
                  Inserisci le credenziali dell’account admin. L’accesso resta
                  attivo in questo browser e il token GitHub viene ricordato: non
                  dovrai inserirlo di nuovo a ogni visita.
                </p>
              </div>

              <label className="field">
                <span className="field__label">Nome utente</span>
                <input
                  className="input"
                  value={loginForm.username}
                  onChange={(event) => {
                    setLoginError('')
                    setLoginForm((previous) => ({
                      ...previous,
                      username: event.target.value,
                    }))
                  }}
                  placeholder="admin"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  required
                />
              </label>

              <label className="field">
                <span className="field__label">Password</span>
                <span className="field__secret">
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    value={loginForm.password}
                    onChange={(event) => {
                      setLoginError('')
                      setLoginForm((previous) => ({
                        ...previous,
                        password: event.target.value,
                      }))
                    }}
                    placeholder="Password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="field__eye"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? 'Nascondi password' : 'Mostra password'
                    }
                  >
                    {showPassword ? (
                      <EyeOffIcon size={18} />
                    ) : (
                      <EyeIcon size={18} />
                    )}
                  </button>
                </span>
              </label>

              {loginError && (
                <div className="alert alert--error" role="alert">
                  <WarningIcon size={18} aria-hidden="true" />
                  <span>{loginError}</span>
                </div>
              )}

              <button type="submit" className="btn btn-dark connect__submit">
                <ShieldIcon size={18} aria-hidden="true" />
                Accedi
              </button>

              <p className="connect__privacy">
                <ShieldIcon size={15} aria-hidden="true" />
                L’account vale solo per questo pannello nel browser: nessuna
                password viene inviata a GitHub o ad altri server.
              </p>
            </form>
          </div>
        ) : mode === 'github' && (!config || editingToken) ? (
          <div className="admin-scroll">
            <form className="connect" onSubmit={handleConnect}>
              <div className="connect__intro">
                <span className="connect__badge">
                  <ShieldIcon size={16} aria-hidden="true" />
                  Salvataggio online
                </span>
                <h3>
                  {editingToken
                    ? 'Aggiorna il token GitHub'
                    : 'Salva il token GitHub'}
                </h3>
                <p>
                  Questo sito è statico e vive su GitHub Pages. Il pannello salva{' '}
                  <code>public/data.json</code> direttamente nel repository con le
                  API di GitHub. Ti basta inserire il token una sola volta: resta
                  salvato solo in questo browser.
                </p>
              </div>

              <ol className="connect__steps">
                <li>
                  <span>1</span>
                  <p>
                    Crea un <strong>token fine-grained</strong> su GitHub e
                    limitane l’accesso al repository del sito.
                  </p>
                </li>
                <li>
                  <span>2</span>
                  <p>
                    Nei permessi del token attiva{' '}
                    <strong>Contents: Read and write</strong>.
                  </p>
                </li>
                <li>
                  <span>3</span>
                  <p>
                    Inserisci repository, branch e token qui sotto. Il token viene
                    salvato in questo browser, non nel repository.
                  </p>
                </li>
              </ol>

              <a
                className="connect__link"
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noreferrer noopener"
              >
                Crea un token su GitHub
                <ExternalIcon size={15} aria-hidden="true" />
              </a>

              <div className="field-grid field-grid--2">
                <label className="field">
                  <span className="field__label">Repository GitHub</span>
                  <input
                    className="input"
                    value={form.repo}
                    onChange={(event) => {
                      setConnectError('')
                      setForm((previous) => ({
                        ...previous,
                        repo: event.target.value,
                      }))
                    }}
                    placeholder="utente/nome-repository"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    disabled={connecting}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Branch</span>
                  <input
                    className="input"
                    value={form.branch}
                    onChange={(event) => {
                      setConnectError('')
                      setForm((previous) => ({
                        ...previous,
                        branch: event.target.value,
                      }))
                    }}
                    placeholder="main"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    disabled={connecting}
                  />
                </label>
              </div>

              <label className="field">
                <span className="field__label">Token GitHub</span>
                <span className="field__secret">
                  <input
                    className="input"
                    type={showToken ? 'text' : 'password'}
                    value={form.token}
                    onChange={(event) => {
                      setConnectError('')
                      setForm((previous) => ({
                        ...previous,
                        token: event.target.value,
                      }))
                    }}
                    placeholder="github_pat_…"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    disabled={connecting}
                  />
                  <button
                    type="button"
                    className="field__eye"
                    onClick={() => setShowToken((value) => !value)}
                    aria-label={showToken ? 'Nascondi token' : 'Mostra token'}
                  >
                    {showToken ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                  </button>
                </span>
                <span className="field__hint">
                  Serve solo il permesso «Contents: Read and write» sul
                  repository. Viene salvato in questo browser, non nel repository.
                </span>
              </label>

              {connectError && (
                <div className="alert alert--error" role="alert">
                  <WarningIcon size={18} aria-hidden="true" />
                  <span>{connectError}</span>
                </div>
              )}

              <div className="connect__actions">
                <button
                  type="submit"
                  className="btn btn-dark connect__submit"
                  disabled={connecting}
                >
                  {connecting ? (
                    <>
                      <span className="mini-spinner mini-spinner--light" />
                      Verifico il repository…
                    </>
                  ) : (
                    <>
                      <ShieldIcon size={18} aria-hidden="true" />
                      {editingToken
                        ? 'Aggiorna token e verifica'
                        : 'Salva token e verifica'}
                    </>
                  )}
                </button>
                {editingToken && config && (
                  <button
                    type="button"
                    className="btn btn-line"
                    onClick={cancelEditToken}
                    disabled={connecting}
                  >
                    Annulla
                  </button>
                )}
              </div>

              <p className="connect__privacy">
                <ShieldIcon size={15} aria-hidden="true" />
                Il token viene salvato solo in questo browser (localStorage) e
                inviato solo a <code>api.github.com</code>. Non finisce mai in{' '}
                <code>data.json</code> né nel repository.
              </p>
            </form>
          </div>
        ) : (
          <>
            {mode === 'github' && config && (
              <div className="admin-github-bar">
                <div className="admin-github-bar__info">
                  <span className="admin-github-bar__dot" aria-hidden="true" />
                  <div>
                    <strong>{config.repo}</strong>
                    <span>
                      branch {config.branch} · public/data.json
                    </span>
                  </div>
                </div>
                <div className="admin-github-bar__actions">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={startEditToken}
                    disabled={saving}
                  >
                    Cambia token
                  </button>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={handleDisconnect}
                    disabled={saving}
                  >
                    Scollega
                  </button>
                </div>
              </div>
            )}

            <div
              className="admin-tabs"
              role="tablist"
              aria-label="Sezioni del pannello admin"
            >
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`admin-tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`admin-panel-${id}`}
                  className={`admin-tab${tab === id ? ' is-active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  {id === 'games' && (
                    <span className="admin-tab__count">{draft.games.length}</span>
                  )}
                  {id === 'history' && (
                    <span className="admin-tab__count">
                      {draft.history.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="admin-body">
              {tab === 'colors' && (
                <div
                  className="admin-panel"
                  id="admin-panel-colors"
                  role="tabpanel"
                  aria-labelledby="admin-tab-colors"
                  key="colors"
                >
                  <div className="admin-intro">
                    <h3>Colori del sito</h3>
                    <p>
                      Scegli una palette: l’anteprima si applica subito al
                      sito. Premi «Salva modifiche» per renderla definitiva.
                      Ogni palette ha una versione chiara e una scura.
                    </p>
                  </div>

                  <fieldset className="form-block palette-block">
                    <legend>Modalità di anteprima</legend>
                    <div className="palette-modes" role="group" aria-label="Modalità di anteprima">
                      <button
                        type="button"
                        className={`btn btn-line palette-mode${theme === 'light' ? ' is-active' : ''}`}
                        aria-pressed={theme === 'light'}
                        onClick={() => {
                          if (theme !== 'light') onToggleTheme()
                        }}
                      >
                        Chiaro
                      </button>
                      <button
                        type="button"
                        className={`btn btn-line palette-mode${theme === 'dark' ? ' is-active' : ''}`}
                        aria-pressed={theme === 'dark'}
                        onClick={() => {
                          if (theme !== 'dark') onToggleTheme()
                        }}
                      >
                        Scuro
                      </button>
                    </div>
                  </fieldset>

                  <fieldset className="form-block">
                    <legend>Palette disponibili</legend>
                    <div
                      className="palette-grid"
                      role="radiogroup"
                      aria-label="Palette del sito"
                    >
                      {PALETTES.map((palette) => {
                        const selected = draft.palette === palette.id
                        const colors = palette.light
                        return (
                          <button
                            key={palette.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`palette-card${selected ? ' is-active' : ''}`}
                            onClick={() => choosePalette(palette.id)}
                          >
                            <span
                              className="palette-card__preview"
                              style={{
                                background: colors.paper,
                                borderColor: colors.ink,
                              }}
                            >
                              <span
                                className="palette-card__bar"
                                style={{ background: colors.ink }}
                              />
                              <span
                                className="palette-card__card"
                                style={{
                                  background: colors.cream,
                                  borderColor: colors.ink,
                                }}
                              >
                                <span
                                  className="palette-card__line"
                                  style={{ background: colors.ink }}
                                />
                                <span
                                  className="palette-card__line palette-card__line--short"
                                  style={{ background: colors.muted }}
                                />
                                <span
                                  className="palette-card__btn"
                                  style={{
                                    background: colors.lime,
                                    borderColor: colors.ink,
                                  }}
                                />
                              </span>
                              <span className="palette-card__dots">
                                <span
                                  style={{
                                    background: colors.coral,
                                    borderColor: colors.ink,
                                  }}
                                />
                                <span
                                  style={{
                                    background: colors.sky,
                                    borderColor: colors.ink,
                                  }}
                                />
                                <span
                                  style={{
                                    background: colors.violet,
                                    borderColor: colors.ink,
                                  }}
                                />
                                <span
                                  style={{
                                    background: colors.yellow,
                                    borderColor: colors.ink,
                                  }}
                                />
                              </span>
                            </span>
                            <span className="palette-card__meta">
                              <strong>{palette.name}</strong>
                              <small>{palette.note}</small>
                            </span>
                            {selected && (
                              <span
                                className="palette-card__check"
                                aria-hidden="true"
                              >
                                <CheckIcon size={15} />
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                    <p className="field__hint">
                      La palette vale per tutti i visitatori del sito. Chiaro
                      e Scuro restano una preferenza di ogni browser.
                    </p>
                  </fieldset>
                </div>
              )}

              {tab === 'general' && (
                <div
                  className="admin-panel"
                  id="admin-panel-general"
                  role="tabpanel"
                  aria-labelledby="admin-tab-general"
                  key="general"
                >
                  <div className="admin-intro">
                    <h3>Identità e testi</h3>
                    <p>
                      Cambia il nome del sito, i titoli e le frasi del torneo.
                      L’anteprima si aggiorna appena salvi.
                    </p>
                  </div>

                  <fieldset className="form-block">
                    <legend>Brand</legend>
                    <div className="field-grid field-grid--2">
                      <label className="field">
                        <span className="field__label">Nome del sito</span>
                        <input
                          className="input"
                          value={draft.brand}
                          maxLength={LIMITS.brand}
                          onChange={(event) =>
                            updateField('brand', event.target.value)
                          }
                          placeholder="TORNEO GIOCHINI"
                        />
                        <span className="field__count">
                          {draft.brand.length}/{LIMITS.brand}
                        </span>
                      </label>
                      <label className="field">
                        <span className="field__label">
                          Etichetta sopra il titolo
                        </span>
                        <input
                          className="input"
                          value={draft.heroKicker}
                          maxLength={LIMITS.heroKicker}
                          onChange={(event) =>
                            updateField('heroKicker', event.target.value)
                          }
                          placeholder="Sfida settimanale in solitaria"
                        />
                        <span className="field__count">
                          {draft.heroKicker.length}/{LIMITS.heroKicker}
                        </span>
                      </label>
                    </div>
                  </fieldset>

                  <fieldset className="form-block">
                    <legend>Titolo principale</legend>
                    <div className="field-grid field-grid--2">
                      <label className="field">
                        <span className="field__label">Prima riga</span>
                        <input
                          className="input"
                          value={draft.heroTitleTop}
                          maxLength={LIMITS.heroTitleTop}
                          onChange={(event) =>
                            updateField('heroTitleTop', event.target.value)
                          }
                          placeholder="Un dado. Una sfida."
                        />
                        <span className="field__count">
                          {draft.heroTitleTop.length}/{LIMITS.heroTitleTop}
                        </span>
                      </label>
                      <label className="field field--accent">
                        <span className="field__label">
                          Riga in evidenza
                          <span className="field__swatch" aria-hidden="true" />
                        </span>
                        <input
                          className="input"
                          value={draft.heroTitleAccent}
                          maxLength={LIMITS.heroTitleAccent}
                          onChange={(event) =>
                            updateField('heroTitleAccent', event.target.value)
                          }
                          placeholder="Ogni giorno."
                        />
                        <span className="field__count">
                          {draft.heroTitleAccent.length}/{LIMITS.heroTitleAccent}
                        </span>
                      </label>
                    </div>
                    <label className="field">
                      <span className="field__label">Sottotitolo</span>
                      <textarea
                        className="input textarea"
                        rows={3}
                        value={draft.heroSubtitle}
                        maxLength={LIMITS.heroSubtitle}
                        onChange={(event) =>
                          updateField('heroSubtitle', event.target.value)
                        }
                      />
                      <span className="field__count">
                        {draft.heroSubtitle.length}/{LIMITS.heroSubtitle}
                      </span>
                    </label>
                  </fieldset>

                  <fieldset className="form-block">
                    <legend>Sezioni della pagina</legend>
                    <div className="field-grid field-grid--2">
                      <label className="field">
                        <span className="field__label">Titolo classifica</span>
                        <input
                          className="input"
                          value={draft.scoreboardTitle}
                          maxLength={LIMITS.scoreboardTitle}
                          onChange={(event) =>
                            updateField('scoreboardTitle', event.target.value)
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">
                          Titolo lista giochi
                        </span>
                        <input
                          className="input"
                          value={draft.gamesTitle}
                          maxLength={LIMITS.gamesTitle}
                          onChange={(event) =>
                            updateField('gamesTitle', event.target.value)
                          }
                        />
                      </label>
                    </div>
                    <label className="field">
                      <span className="field__label">
                        Frase sotto la classifica
                      </span>
                      <textarea
                        className="input textarea"
                        rows={2}
                        value={draft.scoreboardSubtitle}
                        maxLength={LIMITS.scoreboardSubtitle}
                        onChange={(event) =>
                          updateField('scoreboardSubtitle', event.target.value)
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">
                        Frase sotto la lista giochi
                      </span>
                      <textarea
                        className="input textarea"
                        rows={2}
                        value={draft.gamesSubtitle}
                        maxLength={LIMITS.gamesSubtitle}
                        onChange={(event) =>
                          updateField('gamesSubtitle', event.target.value)
                        }
                      />
                    </label>
                  </fieldset>

                  <fieldset className="form-block">
                    <legend>Footer</legend>
                    <label className="field">
                      <span className="field__label">Testo del footer</span>
                      <textarea
                        className="input textarea"
                        rows={2}
                        value={draft.footerText}
                        maxLength={LIMITS.footerText}
                        onChange={(event) =>
                          updateField('footerText', event.target.value)
                        }
                      />
                      <span className="field__count">
                        {draft.footerText.length}/{LIMITS.footerText}
                      </span>
                    </label>
                  </fieldset>
                </div>
              )}

              {tab === 'games' && (
                <div
                  className="admin-panel"
                  id="admin-panel-games"
                  role="tabpanel"
                  aria-labelledby="admin-tab-games"
                  key="games"
                >
                  <div className="admin-games-head">
                    <div className="admin-intro">
                      <h3>La lista dei giochi</h3>
                      <p>
                        Aggiungi, modifica, riordina o rimuovi i giochi. Per
                        ognuno puoi indicare il link e un punteggio massimo.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-dark btn-add"
                      onClick={addGame}
                      disabled={draft.games.length >= LIMITS.maxGames}
                    >
                      <PlusIcon size={18} aria-hidden="true" />
                      Aggiungi gioco
                    </button>
                  </div>

                  <div className="admin-rule">
                    <div className="admin-rule__copy">
                      <span className="admin-rule__badge">
                        <GamepadIcon size={14} aria-hidden="true" />
                        Regola del punteggio
                      </span>
                      <h4>Quando è vittoria?</h4>
                      <p>
                        Nei giochi con un punteggio massimo vinci se totalizzi
                        almeno la percentuale indicata qui sotto. Negli altri
                        giochi scegli direttamente vinto o perso.
                      </p>
                    </div>
                    <label className="field field--threshold">
                      <span className="field__label">
                        Percentuale per vincere
                      </span>
                      <span className="input-affix">
                        <input
                          className="input"
                          type="number"
                          inputMode="numeric"
                          min={LIMITS.minThreshold}
                          max={LIMITS.maxThreshold}
                          step={1}
                          value={draft.winThreshold}
                          onChange={(event) => {
                            const parsed = event.currentTarget.valueAsNumber
                            updateField(
                              'winThreshold',
                              Number.isFinite(parsed)
                                ? Math.round(parsed)
                                : 0,
                            )
                          }}
                          aria-label="Percentuale per vincere"
                        />
                        <span className="input-affix__suffix" aria-hidden="true">
                          %
                        </span>
                      </span>
                      <span className="field__hint">
                        Default 75%. Vale per tutti i giochi con un punteggio
                        massimo.
                      </span>
                    </label>
                  </div>

                  <div className="admin-games">
                    {draft.games.map((game, index) => {
                      const open = expandedGame === game.id
                      const tone = gameTone(index)
                      const hasLink = URL_PATTERN.test(game.url.trim())
                      return (
                        <div
                          key={game.id}
                          className={`admin-game tone-${tone}${open ? ' is-open' : ''}${flashId === game.id ? ' is-new' : ''}`}
                        >
                          <div className="admin-game__head">
                            <button
                              type="button"
                              className="admin-game__toggle"
                              onClick={() =>
                                setExpandedGame(open ? null : game.id)
                              }
                              aria-expanded={open}
                              aria-controls={`game-fields-${game.id}`}
                            >
                              <span
                                className="admin-game__emoji"
                                aria-hidden="true"
                              >
                                {game.emoji || '🎮'}
                              </span>
                              <span className="admin-game__summary">
                                <strong>{game.title || 'Senza titolo'}</strong>
                                <span>
                                  {game.maxScore !== null
                                    ? `Punteggio max ${formatNumber(game.maxScore)} · vinci da ${formatNumber(winningScore(game.maxScore, draft.winThreshold))} (${draft.winThreshold}%)`
                                    : 'Vinto o perso · nessun punteggio'}
                                </span>
                              </span>
                              <span className="admin-game__index">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <ChevronDownIcon
                                size={18}
                                className="admin-game__chevron"
                                aria-hidden="true"
                              />
                            </button>
                            <div className="admin-game__tools">
                              {hasLink && (
                                <a
                                  className="tool-btn"
                                  href={game.url.trim()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Apri il link di ${game.title || 'questo gioco'}`}
                                  title="Apri il link del gioco"
                                >
                                  <ExternalIcon size={15} />
                                </a>
                              )}
                              <button
                                type="button"
                                className="tool-btn"
                                onClick={() => moveGame(index, -1)}
                                disabled={index === 0}
                                aria-label={`Sposta su ${game.title || 'gioco'}`}
                                title="Sposta su"
                              >
                                <ArrowUpIcon size={16} />
                              </button>
                              <button
                                type="button"
                                className="tool-btn"
                                onClick={() => moveGame(index, 1)}
                                disabled={index === draft.games.length - 1}
                                aria-label={`Sposta giù ${game.title || 'gioco'}`}
                                title="Sposta giù"
                              >
                                <ArrowDownSmallIcon size={16} />
                              </button>
                              <button
                                type="button"
                                className="tool-btn tool-btn--danger"
                                onClick={() =>
                                  setConfirm({
                                    kind: 'delete-game',
                                    id: game.id,
                                    title: game.title || 'questo gioco',
                                  })
                                }
                                disabled={draft.games.length <= 1}
                                aria-label={`Rimuovi ${game.title || 'gioco'}`}
                                title={
                                  draft.games.length <= 1
                                    ? 'Devi tenere almeno un gioco'
                                    : 'Rimuovi gioco'
                                }
                              >
                                <TrashIcon size={16} />
                              </button>
                            </div>
                          </div>

                          {open && (
                            <div
                              className="admin-game__fields"
                              id={`game-fields-${game.id}`}
                            >
                              <div className="admin-game__row">
                                <label className="field field--emoji">
                                  <span className="field__label">Emoji</span>
                                  <input
                                    className="input input--emoji"
                                    value={game.emoji}
                                    maxLength={LIMITS.gameEmoji}
                                    onChange={(event) =>
                                      updateGame(game.id, {
                                        emoji: event.target.value,
                                      })
                                    }
                                  />
                                </label>
                                <label className="field field--grow">
                                  <span className="field__label">
                                    Titolo del gioco
                                  </span>
                                  <input
                                    id={`game-title-${game.id}`}
                                    className="input"
                                    value={game.title}
                                    maxLength={LIMITS.gameTitle}
                                    onChange={(event) =>
                                      updateGame(game.id, {
                                        title: event.target.value,
                                      })
                                    }
                                    placeholder="Nome del gioco"
                                  />
                                </label>
                                <label className="field field--score">
                                  <span className="field__label">
                                    Punteggio massimo{' '}
                                    <em className="field__optional">
                                      opzionale
                                    </em>
                                  </span>
                                  <input
                                    className="input"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={LIMITS.maxGameScore}
                                    step={1}
                                    placeholder="Nessuno"
                                    value={game.maxScore ?? ''}
                                    onChange={(event) => {
                                      const raw = event.target.value
                                      if (raw.trim() === '') {
                                        updateGame(game.id, { maxScore: null })
                                        return
                                      }
                                      const parsed = event.currentTarget.valueAsNumber
                                      updateGame(game.id, {
                                        maxScore: Number.isFinite(parsed)
                                          ? Math.round(parsed)
                                          : null,
                                      })
                                    }}
                                    aria-label={`Punteggio massimo di ${game.title || 'gioco'}`}
                                  />
                                </label>
                              </div>

                              <label className="field">
                                <span className="field__label">
                                  Link al gioco{' '}
                                  <em className="field__optional">opzionale</em>
                                </span>
                                <input
                                  className="input"
                                  type="text"
                                  inputMode="url"
                                  value={game.url}
                                  maxLength={LIMITS.gameUrl}
                                  onChange={(event) =>
                                    updateGame(game.id, {
                                      url: event.target.value,
                                    })
                                  }
                                  placeholder="https://… oppure steam://…"
                                  autoComplete="off"
                                  spellCheck={false}
                                />
                                <span className="field__hint">
                                  Quando il gioco esce dal dado, il sito si apre
                                  da solo in una nuova scheda. Sono ammessi link
                                  http://, https:// e steam://.
                                </span>
                              </label>

                              {game.maxScore !== null && (
                                <p className="admin-game__rule">
                                  <strong>
                                    {formatNumber(
                                      winningScore(
                                        game.maxScore,
                                        draft.winThreshold,
                                      ),
                                    )}{' '}
                                    punti
                                  </strong>{' '}
                                  per vincere: {draft.winThreshold}% di{' '}
                                  {formatNumber(game.maxScore)}. Sotto la soglia
                                  è sconfitta.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {draft.games.length >= LIMITS.maxGames && (
                    <p className="admin-games__limit">
                      Hai raggiunto il limite di {LIMITS.maxGames} giochi.
                    </p>
                  )}
                </div>
              )}

              {tab === 'history' && (
                <div
                  className="admin-panel"
                  id="admin-panel-history"
                  role="tabpanel"
                  aria-labelledby="admin-tab-history"
                  key="history"
                >
                  <div className="admin-intro">
                    <h3>Lo storico delle sfide</h3>
                    <p>
                      Tutte le giornate restano qui, dalla più recente. Puoi
                      eliminare una giornata se hai registrato un errore: la
                      modifica viene salvata con il resto del pannello.
                    </p>
                  </div>

                  {sortedHistory.length === 0 ? (
                    <div className="admin-history-empty">
                      <span aria-hidden="true">🎲</span>
                      <strong>Nessuna giornata registrata</strong>
                      <p>
                        I risultati del torneo appariranno qui dopo la prima
                        sfida.
                      </p>
                    </div>
                  ) : (
                    <div className="admin-history">
                      {sortedHistory.map((day) => {
                        const stats = dayStats(day)
                        return (
                          <article className="admin-day" key={day.date}>
                            <header className="admin-day__head">
                              <div className="admin-day__date">
                                <strong>{formatDayLong(day.date, true)}</strong>
                                <span>
                                  {stats.played}{' '}
                                  {stats.played === 1 ? 'gioco' : 'giochi'} ·{' '}
                                  {stats.wins}{' '}
                                  {stats.wins === 1 ? 'vittoria' : 'vittorie'} ·{' '}
                                  {stats.losses}{' '}
                                  {stats.losses === 1
                                    ? 'sconfitta'
                                    : 'sconfitte'}
                                </span>
                              </div>
                              <span className="admin-day__score">
                                <strong>{stats.points}</strong>{' '}
                                {stats.points === 1 ? 'punto' : 'punti'}
                              </span>
                              <button
                                type="button"
                                className="tool-btn tool-btn--danger"
                                onClick={() =>
                                  setConfirm({
                                    kind: 'delete-day',
                                    date: day.date,
                                  })
                                }
                                aria-label={`Elimina la giornata di ${formatDayLong(day.date)}`}
                                title="Elimina giornata"
                              >
                                <TrashIcon size={16} />
                              </button>
                            </header>
                            <ul className="admin-day__results">
                              {day.results.map((result, index) => (
                                <li
                                  key={`${result.gameId}-${result.at}-${index}`}
                                  className={`admin-result is-${result.outcome}`}
                                >
                                  <span
                                    className="admin-result__emoji"
                                    aria-hidden="true"
                                  >
                                    {result.emoji}
                                  </span>
                                  <span className="admin-result__title">
                                    <strong>{result.title}</strong>
                                    {result.score !== null &&
                                      result.maxScore !== null && (
                                        <small>
                                          {formatNumber(result.score)} /{' '}
                                          {formatNumber(result.maxScore)}{' '}
                                          punti
                                        </small>
                                      )}
                                  </span>
                                  <span
                                    className={`admin-result__badge is-${result.outcome}`}
                                  >
                                    {result.outcome === 'win'
                                      ? 'Vinto'
                                      : 'Perso'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <footer className="admin-foot">
              <div className="admin-foot__messages">
                {!validation.ok ? (
                  <p className="admin-foot__error" role="alert">
                    <WarningIcon size={16} aria-hidden="true" />
                    <span>{validation.error}</span>
                  </p>
                ) : saveError ? (
                  <p className="admin-foot__error" role="alert">
                    <WarningIcon size={16} aria-hidden="true" />
                    <span>{saveError}</span>
                  </p>
                ) : saveNotice ? (
                  <p className="admin-foot__ok" role="status">
                    <CheckIcon size={16} aria-hidden="true" />
                    <span>{saveNotice}</span>
                  </p>
                ) : (
                  <p className="admin-foot__hint">
                    {dirty
                      ? 'Modifiche non ancora pubblicate.'
                      : `Ultimo aggiornamento: ${formatUpdatedAt(baseline.updatedAt)}`}
                  </p>
                )}
              </div>

              <div className="admin-foot__actions">
                <button
                  type="button"
                  className="btn btn-line btn-quiet"
                  onClick={() => setConfirm({ kind: 'discard' })}
                  disabled={!dirty || saving}
                >
                  Scarta
                </button>
                <button
                  type="button"
                  className={`btn ${justSaved ? 'btn-success' : 'btn-dark'}`}
                  onClick={() => void handleSave()}
                  disabled={!dirty || saving || !validation.ok}
                >
                  {saving ? (
                    <>
                      <span className="mini-spinner mini-spinner--light" />
                      {mode === 'local' ? 'Salvo…' : 'Pubblico…'}
                    </>
                  ) : justSaved ? (
                    <>
                      <CheckIcon size={18} aria-hidden="true" />
                      Salvato!
                    </>
                  ) : (
                    <>
                      {mode === 'local'
                        ? 'Salva modifiche'
                        : 'Pubblica su GitHub'}
                      <ArrowRightIcon size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </footer>
          </>
        )}
      </div>

      {confirm && (
        <div className="confirm-layer">
          <div
            className="confirm-backdrop"
            onClick={() => setConfirm(null)}
            aria-hidden="true"
          />
          <div
            ref={confirmBoxRef}
            className="confirm-box"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-text"
          >
            <span className="confirm-box__icon" aria-hidden="true">
              <WarningIcon size={22} />
            </span>
            <h3 id="confirm-title">{confirmTitle}</h3>
            <p id="confirm-text">{confirmText}</p>
            <div className="confirm-box__actions">
              <button
                type="button"
                className="btn btn-line"
                onClick={() => setConfirm(null)}
                autoFocus
              >
                {confirmCancel}
              </button>
              <button
                type="button"
                className={`btn ${confirmDanger ? 'btn-danger' : 'btn-dark'}`}
                onClick={handleConfirm}
              >
                {confirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
