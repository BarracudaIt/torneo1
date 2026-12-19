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

export type LoadedTournament = {
  state: TournamentState
  mode: StorageMode
  fallback: boolean
}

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

export function loadGithubSession(): GithubConfig | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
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
    // Storage can be unavailable in private modes.
  }
  return null
}

export function storeGithubSession(config: GithubConfig): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(config))
  } catch {
    // The connection still works for the current page view.
  }
}

export function clearGithubSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Nothing to clear.
  }
}

function cleanConfig(config: GithubConfig): GithubConfig {
  const repo = config.repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '')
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

async function describeGithubFailure(
  response: Response,
  context: 'verify' | 'save',
): Promise<string> {
  const remaining = response.headers.get('x-ratelimit-remaining')
  if (response.status === 401) {
    return 'Token GitHub non valido o scaduto. Controlla il token e riprova.'
  }
  if (response.status === 403 && remaining === '0') {
    return 'Troppe richieste a GitHub. Riprova tra qualche minuto.'
  }
  if (response.status === 403) {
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
  return context === 'verify'
    ? 'Non riesco a verificare il repository su GitHub. Riprova.'
    : 'GitHub non ha accettato il salvataggio. Riprova tra poco.'
}

function contentsUrl(repo: string, branch: string): string {
  return `${API}/repos/${repo}/contents/${DATA_PATH}?ref=${encodeURIComponent(branch)}`
}

export async function verifyGithubConfig(input: GithubConfig): Promise<GithubConfig> {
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

export async function saveGithubState(
  input: GithubConfig,
  state: TournamentState,
): Promise<TournamentState> {
  const config = cleanConfig(input)
  const payload = `${JSON.stringify(state, null, 2)}\n`
  const encoded = toBase64(payload)

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const currentResponse = await githubFetch(
      contentsUrl(config.repo, config.branch),
      config.token,
    )
    if (!currentResponse.ok) {
      throw new Error(await describeGithubFailure(currentResponse, 'save'))
    }
    const current: unknown = await currentResponse.json().catch(() => null)
    const sha =
      current &&
      typeof current === 'object' &&
      'sha' in current &&
      typeof current.sha === 'string'
        ? current.sha
        : undefined

    const timeLabel = new Intl.DateTimeFormat('it-IT', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date())

    const putResponse = await githubFetch(
      `${API}/repos/${config.repo}/contents/${DATA_PATH}`,
      config.token,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Aggiorna il torneo — ${timeLabel}`,
          content: encoded,
          branch: config.branch,
          ...(sha ? { sha } : {}),
        }),
      },
    )

    if (putResponse.ok) return state

    if ((putResponse.status === 409 || putResponse.status === 422) && attempt === 0) {
      continue
    }
    throw new Error(await describeGithubFailure(putResponse, 'save'))
  }

  throw new Error('Salvataggio su GitHub non riuscito. Riprova tra poco.')
}
