import { afterEach, describe, expect, test } from 'bun:test'
import {
  checkAdminCredentials,
  mutateGithubState,
  saveGithubState,
} from '../src/client/storage'
import { DEFAULT_STATE } from '../src/shared/defaults'
import type {
  GameResult,
  GithubConfig,
  TournamentState,
} from '../src/shared/types'

const originalFetch = globalThis.fetch
const config: GithubConfig = {
  repo: 'BarracudaIt/torneo1',
  branch: 'main',
  token: 'test-token',
}

afterEach(() => {
  globalThis.fetch = originalFetch
})

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

function fileBody(state: TournamentState, sha: string) {
  return {
    sha,
    encoding: 'base64',
    content: Buffer.from(JSON.stringify(state), 'utf8').toString('base64'),
  }
}

function makeState(patch: Partial<TournamentState> = {}): TournamentState {
  return { ...structuredClone(DEFAULT_STATE), ...patch }
}

function makeResult(overrides: Partial<GameResult> = {}): GameResult {
  return {
    gameId: 'g1',
    emoji: '🌍',
    title: 'Geoguesser',
    url: 'https://www.geoguessr.com/it/daily-challenges',
    outcome: 'win',
    score: 19000,
    maxScore: 25000,
    at: 1,
    ...overrides,
  }
}

function mockFetch(responses: Response[]) {
  const calls: { url: string; init?: RequestInit }[] = []
  const queue = [...responses]
  globalThis.fetch = (async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    calls.push({ url: String(input), init })
    const response = queue.shift()
    if (!response) throw new Error('Unexpected fetch call')
    return response
  }) as typeof fetch
  return calls
}

function putBodies(calls: { init?: RequestInit }[]): Record<string, unknown>[] {
  return calls
    .filter((call) => call.init?.method === 'PUT')
    .map((call) => JSON.parse(String(call.init?.body)) as Record<string, unknown>)
}

describe('GitHub storage', () => {
  test('retries a 409 conflict with the fresh SHA and never uses cached responses', async () => {
    const base = makeState({ updatedAt: 10 })
    const next = makeState({ updatedAt: 99, brand: 'TORNEO NUOVO' })
    const calls = mockFetch([
      jsonResponse(fileBody(base, 'sha-old')),
      jsonResponse({ message: 'public/data.json does not match sha' }, 409),
      jsonResponse(fileBody(base, 'sha-new')),
      jsonResponse({ content: { sha: 'sha-3' } }),
    ])

    const saved = await saveGithubState(config, next, { expectedUpdatedAt: 10 })

    expect(saved.updatedAt).toBe(99)
    expect(saved.brand).toBe('TORNEO NUOVO')
    const puts = putBodies(calls)
    expect(puts.length).toBe(2)
    expect(puts[0]?.sha).toBe('sha-old')
    expect(puts[1]?.sha).toBe('sha-new')
    expect(calls.every((call) => call.init?.cache === 'no-store')).toBe(true)
    expect(calls[0]?.url).toContain('contents/public/data.json')
  })

  test('does not overwrite results saved elsewhere when admin data is stale', async () => {
    const remote = makeState({ updatedAt: 50 })
    const admin = makeState({ updatedAt: 20, brand: 'MODIFICA ADMIN' })
    const calls = mockFetch([jsonResponse(fileBody(remote, 'sha-remote'))])

    await expect(
      saveGithubState(config, admin, { expectedUpdatedAt: 20 }),
    ).rejects.toThrow(/cambiati dopo l’apertura del pannello/)
    expect(putBodies(calls).length).toBe(0)
  })

  test('applies a result on top of the latest remote data after a conflict', async () => {
    const otherResult = makeResult({ gameId: 'g2', title: 'Flage', at: 2 })
    const firstRemote = makeState({ updatedAt: 50 })
    const secondRemote = makeState({
      updatedAt: 60,
      history: [{ date: '2026-12-20', results: [otherResult], updatedAt: 60 }],
    })
    const newResult = makeResult({ gameId: 'g3', title: 'wonderhop', at: 3 })
    const seenBases: number[] = []
    const calls = mockFetch([
      jsonResponse(fileBody(firstRemote, 'sha-1')),
      jsonResponse({ message: 'is at sha-1 but expected sha-0' }, 409),
      jsonResponse(fileBody(secondRemote, 'sha-2')),
      jsonResponse({ content: { sha: 'sha-3' } }),
    ])

    const outcome = await mutateGithubState(config, (current) => {
      seenBases.push(current.updatedAt)
      const day = current.history.find((entry) => entry.date === '2026-12-20')
      const history = day
        ? current.history.map((entry) =>
            entry.date === '2026-12-20'
              ? {
                  ...entry,
                  results: [...entry.results, newResult],
                  updatedAt: 77,
                }
              : entry,
          )
        : [...current.history, { date: '2026-12-20', results: [newResult], updatedAt: 77 }]
      return {
        state: { ...current, updatedAt: 77, history },
        value: current.history.length,
      }
    })

    expect(seenBases).toEqual([50, 60])
    expect(outcome.value).toBe(1)
    expect(outcome.state.history.length).toBe(1)
    expect(outcome.state.history[0]?.results.length).toBe(2)
    const puts = putBodies(calls)
    expect(puts.length).toBe(2)
    expect(puts[1]?.sha).toBe('sha-2')
    const sent = Buffer.from(String(puts[1]?.content), 'base64').toString('utf8')
    expect(sent).toContain('Flage')
    expect(sent).toContain('wonderhop')
  })

  test('reports rate limits clearly instead of blaming token permissions', async () => {
    mockFetch([
      jsonResponse(fileBody(makeState(), 'sha-1')),
      jsonResponse(
        { message: 'You have exceeded a secondary rate limit.' },
        403,
        { 'x-ratelimit-remaining': '0' },
      ),
      jsonResponse(fileBody(makeState(), 'sha-2')),
      jsonResponse({ content: { sha: 'sha-3' } }),
    ])

    const saved = await saveGithubState(config, makeState({ updatedAt: 5 }))
    expect(saved.updatedAt).toBe(5)
  })
})

describe('Admin account', () => {
  test('accepts only the fixed admin credentials', () => {
    expect(checkAdminCredentials('admin', 'belgioco')).toBe(true)
    expect(checkAdminCredentials(' admin ', 'belgioco')).toBe(true)
    expect(checkAdminCredentials('admin', 'sbagliata')).toBe(false)
    expect(checkAdminCredentials('altro', 'belgioco')).toBe(false)
  })
})
