import { formatNumber } from '../../shared/history'
import { winningScore } from '../../shared/schema'
import type { TournamentState } from '../../shared/types'
import { gameTone } from '../ui'
import { DieIcon, ExternalIcon, SparkleIcon } from './Icons'
import { Reveal } from './Reveal'

type GamesProps = {
  state: TournamentState
  onDraw: () => void
}

export function Games({ state, onDraw }: GamesProps) {
  return (
    <section className="section games" id="giochi" aria-labelledby="games-title">
      <Reveal className="section-head section-head--games">
        <div className="section-head__copy">
          <p className="eyebrow">
            <span className="eyebrow__mark" aria-hidden="true" />
            La lista ufficiale
          </p>
          <h2 id="games-title" className="section-title">
            {state.gamesTitle}
          </h2>
          {state.gamesSubtitle && (
            <p className="section-sub">{state.gamesSubtitle}</p>
          )}
        </div>
        <button type="button" className="btn btn-line btn-head" onClick={onDraw}>
          <DieIcon size={20} aria-hidden="true" />
          Lancia il dado
        </button>
      </Reveal>

      <div className="games-grid">
        {state.games.map((game, index) => {
          const hasScore = game.maxScore !== null
          const required =
            game.maxScore !== null
              ? winningScore(game.maxScore, state.winThreshold)
              : 0
          return (
            <Reveal
              key={game.id}
              delay={(index % 4) * 70 + Math.floor(index / 4) * 40}
              className="game-reveal"
            >
              <article
                className={`game-card tone-${gameTone(index)}${
                  hasScore ? ' has-score' : ''
                }`}
              >
                <div className="game-card__top">
                  <span className="game-card__emoji" aria-hidden="true">
                    {game.emoji}
                  </span>
                  <span className="game-card__num">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="game-card__tags">
                  {game.maxScore !== null ? (
                    <span className="game-card__score-tag">
                      Max {formatNumber(game.maxScore)}
                    </span>
                  ) : (
                    <span className="game-card__tag">Vinci o perdi</span>
                  )}
                </div>

                <h3 className="game-card__title">{game.title}</h3>

                {hasScore && (
                  <p className="game-card__rule">
                    Vinci con almeno <strong>{formatNumber(required)}</strong>{' '}
                    punti ({state.winThreshold}% del massimo).
                  </p>
                )}

                <div className="game-card__foot">
                  {game.url ? (
                    <a
                      className="game-card__link"
                      href={game.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Apri ${game.title} in una nuova scheda`}
                    >
                      Apri il gioco
                      <ExternalIcon size={15} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="game-card__nolink">Link non impostato</span>
                  )}
                  <span className="game-card__corner" aria-hidden="true">
                    <SparkleIcon size={16} />
                  </span>
                </div>
              </article>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}
