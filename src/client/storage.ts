import { DEFAULT_STATE } from '../shared/defaults'
import { validateTournament } from '../shared/schema'
import type {
  GithubConfig,
  StorageMode,
  TournamentState,
} from '../shared/types'

const API = 'https://api.github.com'
const DATA_PATH = 'public/data.json'
const SESSION_KEY = 'trio-arena:github'
const ADMIN_SESSION_KEY = 'trio-arena:admin-session'
const ADMIN_USER = 'admin'
const ADMIN_PASSWORD = 'belgioco'
const MAX_ATTEMPTS = 5

export type LoadedTournament = {
  state: TournamentState
  mode: StorageMode
  fallback: boolean
}

/* -------------------------------------------------------------------------- */
/*                               Admin account                                */
/* -------------------------------------------------------------------------- */

export function checkAdminCredentials(
  username: string,
  password: string,
): boolean {
  return username.trim() === ADMIN_USER && password === ADMIN_PASSWORD
}

export function isAdminLoggedIn(): boolean {
  try {
    return window.localStorage.getItem(ADMIN_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function setAdminLoggedIn(loggedIn: boolean): void {
  try {
    if (loggedIn) window.localStorage.setItem(ADMIN_SESSION_KEY, '1')
    else window.localStorage.removeItem(ADMIN_SESSION_KEY)
  } catch {
    // Storage can be unavailable in private modes.
  }
}

/* -------------------------------------------------------------------------- */
/*                               Local storage                                */
/* -------------------------------------------------------------------------- */

function cloneDefaults(): TournamentState {
  return structuredClone(DEFAULT_STATE)
}

export async function loadTournament(): Promise<LoadedTournament> {
  // 1. A local dev/preview server exposes /api/state and saves to public/data.json.
  try {
    const response = await fetch('./api/state', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    const contentType = response.headers.get('content-type') ?? ''
    if (response.ok && contentType.includes('application/json')) {
      const data: unknown = await response.json()
      const result = validateTournament(data)
      if (result.ok) {
        return { state: result.state, mode: 'local', fallback: false }
      }
    }
  } catch {
    // No local server (for example on GitHub Pages): use the static file below.
  }

  // 2. Static hosting (GitHub Pages): the published site ships data.json.
  try {
    const url = new URL('./data.json', window.location.href)
    url.searchParams.set('v', String(Date.now()))
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data: unknown = await response.json()
    const result = validateTournament(data)
    if (!result.ok) throw new Error(result.error)
    return { state: result.state, mode: 'github', fallback: false }
  } catch {
    return {
      state: cloneDefaults(),
      mode: 'github',
      fallback: true,
    }
  }
}

export async function saveLocalState(
  state: TournamentState,
): Promise<TournamentState> {
  const response = await fetch('./api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  }).catch(() => {
    throw new Error(
      'Il server locale non risponde. Avvia l’anteprima con «bun run dev».',
    )
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof data.error === 'string'
        ? data.error
        : 'Salvataggio locale non riuscito.'
    throw new Error(message)
  }
  const result = validateTournament(data)
  if (!result.ok) {
    throw new Error('Il server locale ha restituito dati non validi.')
  }
  return result.state
}

/* -------------------------------------------------------------------------- */
/*                               GitHub storage                               */
/* -------------------------------------------------------------------------- */

export function guessGithubConfig(): { repo: string; branch: string } {
  try {
    const match = window.location.hostname.match(/^([^.]+)\.github\.io$/i)
    if (match) {
      const owner = match[1]!
      const segment = window.location.pathname.split('/').filter(Boolean)[0]
      const repoName = segment ? segment : `${owner}.github.io`
      return { repo: `${owner}/${repoName}`, branch: 'main' }
    }
  } catch {
    // Ignore and return empty fields.
  }
  return { repo: '', branch: 'main' }
}

function parseGithubSession(raw: string | null): GithubConfig | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      'repo' in parsed &&
      'branch' in parsed &&
      'token' in parsed &&
      typeof parsed.repo === 'string' &&
      typeof parsed.branch === 'string' &&
      typeof parsed.token === 'string' &&
      parsed.repo &&
      parsed.branch &&
      parsed.token
    ) {
      return {
        repo: parsed.repo,
        branch: parsed.branch,
        token: parsed.token,
      }
    }
  } catch {
    // Corrupted or unavailable storage.
  }
  return null
}

/**
 * The GitHub connection (including the token) is saved in localStorage so the
 * user does not have to paste the token again on every visit. It stays in this
 * browser only and is never written into the repository.
 */
export function loadGithubSession(): GithubConfig | null {
  try {
    const stored = parseGithubSession(
      window.localStorage.getItem(SESSION_KEY),
    )
    if (stored) return stored
    // Migrate a connection saved by an older version in sessionStorage.
    const legacy = parseGithubSession(
      window.sessionStorage.getItem(SESSION_KEY),
    )
    if (legacy) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(legacy))
      window.sessionStorage.removeItem(SESSION_KEY)
      return legacy
    }
  } catch {
    // Storage can be unavailable in private modes.
  }
  return null
}

export function storeGithubSession(config: GithubConfig): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(config))
  } catch {
    // The connection still works for the current page view.
  }
}

export function clearGithubSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY)
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Nothing to clear.
  }
}

function cleanConfig(config: GithubConfig): GithubConfig {
  const repo = config.repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '')
  const branch = config.branch.trim()
  const token = config.token.trim()
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error('Scrivi il repository nel formato utente/nome-repository.')
  }
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch) || branch.includes('..')) {
    throw new Error('Il nome del branch non è valido (esempio: main).')
  }
  if (!token) {
    throw new Error('Inserisci un token GitHub con permesso di scrittura.')
  }
  return { repo, branch, token }
}

async function githubFetch(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, {
      // Never reuse a cached API response: a stale SHA makes every save fail
      // with 409/422 right after a previous save.
      cache: 'no-store',
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new Error(
      'GitHub non è raggiungibile. Controlla la connessione e riprova.',
    )
  }
}

async function readGithubMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.clone().json()
    if (
      data &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
    ) {
      return data.message
    }
  } catch {
    // The error body is not JSON.
  }
  return ''
}

function isRateLimited(response: Response, apiMessage: string): boolean {
  return (
    (response.status === 403 || response.status === 429) &&
    (response.headers.get('x-ratelimit-remaining') === '0' ||
      /rate limit/i.test(apiMessage))
  )
}

function isRetryable(response: Response, apiMessage: string): boolean {
  return (
    response.status === 409 ||
    response.status === 422 ||
    response.status === 429 ||
    response.status >= 500 ||
    isRateLimited(response, apiMessage)
  )
}

function retryDelay(
  attempt: number,
  response?: Response,
  apiMessage = '',
): number {
  if (response && isRateLimited(response, apiMessage)) {
    return 1500 * (attempt + 1)
  }
  return Math.min(2500, 350 * 2 ** attempt) + Math.floor(Math.random() * 180)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function describeGithubFailure(
  response: Response,
  context: 'verify' | 'save',
): Promise<string> {
  const apiMessage = await readGithubMessage(response)
  const remaining = response.headers.get('x-ratelimit-remaining')
  if (response.status === 401) {
    return 'Token GitHub non valido o scaduto. Aggiorna il token dal pannello e riprova.'
  }
  if (isRateLimited(response, apiMessage)) {
    return 'Troppe richieste a GitHub in poco tempo. Aspetta qualche minuto e riprova.'
  }
  if (response.status === 403) {
    if (/not accessible|resource not accessible/i.test(apiMessage)) {
      return 'Il token GitHub non ha il permesso di scrittura su questo repository. Serve «Contents: Read and write».'
    }
    return 'GitHub ha rifiutato la richiesta. Il token ha il permesso «Contents: Read and write» su questo repository?'
  }
  if (response.status === 404) {
    return context === 'verify'
      ? 'Repository, branch o file public/data.json non trovato. Controlla i dati inseriti.'
      : 'File public/data.json non trovato su GitHub. Controlla repository e branch.'
  }
  if (response.status === 409 || response.status === 422) {
    return 'I dati su GitHub sono cambiati durante il salvataggio. Riprova tra poco.'
  }
  void remaining
  return context === 'verify'
    ? 'Non riesco a verificare il repository su GitHub. Riprova.'
    : 'GitHub non ha accettato il salvataggio. Riprova tra poco.'
}

function contentsUrl(repo: string, branch: string): string {
  return `${API}/repos/${repo}/contents/${DATA_PATH}?ref=${encodeURIComponent(branch)}`
}

export async function verifyGithubConfig(
  input: GithubConfig,
): Promise<GithubConfig> {
  const config = cleanConfig(input)

  const repoResponse = await githubFetch(
    `${API}/repos/${config.repo}`,
    config.token,
  )
  if (!repoResponse.ok) {
    throw new Error(await describeGithubFailure(repoResponse, 'verify'))
  }
  const repoInfo: unknown = await repoResponse.json().catch(() => null)
  if (
    repoInfo &&
    typeof repoInfo === 'object' &&
    'permissions' in repoInfo &&
    repoInfo.permissions &&
    typeof repoInfo.permissions === 'object' &&
    'push' in repoInfo.permissions &&
    repoInfo.permissions.push === false
  ) {
    throw new Error(
      'Il token non ha il permesso di scrittura. Imposta «Contents: Read and write» e riprova.',
    )
  }

  const fileResponse = await githubFetch(
    contentsUrl(config.repo, config.branch),
    config.token,
  )
  if (!fileResponse.ok) {
    throw new Error(await describeGithubFailure(fileResponse, 'verify'))
  }
  const fileInfo: unknown = await fileResponse.json().catch(() => null)
  if (
    !fileInfo ||
    typeof fileInfo !== 'object' ||
    !('sha' in fileInfo) ||
    typeof fileInfo.sha !== 'string'
  ) {
    throw new Error(
      'Il file public/data.json non è stato trovato nel branch indicato.',
    )
  }

  return config
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const chunkSize = 0x8000
  let binary = ''
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return btoa(binary)
}

function fromBase64(encoded: string): string {
  const binary = atob(encoded.replace(/\s+/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new TextDecoder().decode(bytes)
}

type GithubFile = {
  state: TournamentState
  sha: string
}

async function fetchGithubFile(config: GithubConfig): Promise<GithubFile> {
  const response = await githubFetch(
    contentsUrl(config.repo, config.branch),
    config.token,
  )
  if (!response.ok) {
    throw new Error(await describeGithubFailure(response, 'save'))
  }
  const info: unknown = await response.json().catch(() => null)
  if (
    !info ||
    typeof info !== 'object' ||
    !('sha' in info) ||
    typeof info.sha !== 'string' ||
    !('content' in info) ||
    typeof info.content !== 'string'
  ) {
    throw new Error(
      'Il file public/data.json su GitHub non è leggibile. Controlla repository e branch.',
    )
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(fromBase64(info.content))
  } catch {
    throw new Error(
      'Il file public/data.json su GitHub non contiene dati validi.',
    )
  }
  const result = validateTournament(parsed)
  if (!result.ok) {
    throw new Error(`I dati su GitHub non sono validi: ${result.error}`)
  }
  return { state: result.state, sha: info.sha }
}

function commitMessage(): string {
  const timeLabel = new Intl.DateTimeFormat('it-IT', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date())
  return `Aggiorna il torneo — ${timeLabel}`
}

async function putGithubFile(
  config: GithubConfig,
  state: TournamentState,
  sha: string,
): Promise<Response> {
  const encoded = toBase64(`${JSON.stringify(state, null, 2)}\n`)
  return githubFetch(
    `${API}/repos/${config.repo}/contents/${DATA_PATH}`,
    config.token,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage(),
        content: encoded,
        branch: config.branch,
        sha,
      }),
    },
  )
}

function canonicalPayload(state: TournamentState): TournamentState {
  const checked = validateTournament(state)
  if (!checked.ok) throw new Error(checked.error)
  return { ...checked.state, updatedAt: state.updatedAt }
}

/**
 * Reads the latest data.json from GitHub and returns it together with its SHA.
 * The contents endpoint is requested with `cache: 'no-store'`, so the SHA is
 * always the current one.
 */
export async function refreshGithubState(
  input: GithubConfig,
): Promise<TournamentState> {
  const file = await fetchGithubFile(cleanConfig(input))
  return file.state
}

/**
 * Full-state save used by the admin panel.
 *
 * When `expectedUpdatedAt` is given, the save stops if the file on GitHub was
 * changed by someone else after the panel loaded its data (for example a
 * result recorded in another tab), so admin edits never erase new results.
 */
export async function saveGithubState(
  input: GithubConfig,
  state: TournamentState,
  options: { expectedUpdatedAt?: number } = {},
): Promise<TournamentState> {
  const config = cleanConfig(input)
  const payload = canonicalPayload(state)
  let lastMessage = 'Salvataggio su GitHub non riuscito. Riprova tra poco.'

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const file = await fetchGithubFile(config)
    if (
      options.expectedUpdatedAt !== undefined &&
      file.state.updatedAt !== options.expectedUpdatedAt
    ) {
      throw new Error(
        'I dati online sono cambiati dopo l’apertura del pannello (per esempio un risultato registrato nel frattempo). Chiudi e riapri il pannello per aggiornare i dati, poi riprova.',
      )
    }

    const putResponse = await putGithubFile(config, payload, file.sha)
    if (putResponse.ok) return payload

    const apiMessage = await readGithubMessage(putResponse)
    lastMessage = await describeGithubFailure(putResponse, 'save')
    if (isRetryable(putResponse, apiMessage) && attempt < MAX_ATTEMPTS - 1) {
      await sleep(retryDelay(attempt, putResponse, apiMessage))
      continue
    }
    throw new Error(lastMessage)
  }

  throw new Error(lastMessage)
}

export type StateMutation<T> = (current: TournamentState) => {
  state: TournamentState
  value: T
}

/**
 * Read-modify-write against GitHub used to record results and undo them.
 *
 * Every attempt downloads the latest data.json from the API (never a cached
 * copy), applies the change on top of it and commits with the fresh SHA.
 * Conflicts (409/422) and temporary errors are retried, so a result is never
 * lost or refused because the page had an older copy of the data.
 */
export async function mutateGithubState<T>(
  input: GithubConfig,
  mutate: StateMutation<T>,
): Promise<{ state: TournamentState; value: T }> {
  const config = cleanConfig(input)
  let lastMessage = 'Salvataggio su GitHub non riuscito. Riprova tra poco.'

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const file = await fetchGithubFile(config)
    const mutation = mutate(file.state)
    const payload = canonicalPayload(mutation.state)

    const putResponse = await putGithubFile(config, payload, file.sha)
    if (putResponse.ok) {
      return { state: payload, value: mutation.value }
    }

    const apiMessage = await readGithubMessage(putResponse)
    lastMessage = await describeGithubFailure(putResponse, 'save')
    if (isRetryable(putResponse, apiMessage) && attempt < MAX_ATTEMPTS - 1) {
      await sleep(retryDelay(attempt, putResponse, apiMessage))
      continue
    }
    throw new Error(lastMessage)
  }

  throw new Error(lastMessage)
}
