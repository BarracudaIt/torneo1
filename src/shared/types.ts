export type Game = {
  id: string
  emoji: string
  title: string
  url: string
  maxScore: number | null
}

export type Outcome = 'win' | 'lose'

export type GameResult = {
  gameId: string
  emoji: string
  title: string
  url: string
  outcome: Outcome
  score: number | null
  maxScore: number | null
  at: number
}

export type DayRecord = {
  date: string
  results: GameResult[]
  updatedAt: number
}

export type TournamentState = {
  version: 2
  brand: string
  heroKicker: string
  heroTitleTop: string
  heroTitleAccent: string
  heroSubtitle: string
  scoreboardTitle: string
  scoreboardSubtitle: string
  gamesTitle: string
  gamesSubtitle: string
  footerText: string
  /** Id di una palette in `src/shared/palettes.ts`. */
  palette: string
  winThreshold: number
  games: Game[]
  history: DayRecord[]
  updatedAt: number
}

export type StorageMode = 'local' | 'github'

export type GithubConfig = {
  repo: string
  branch: string
  token: string
}
