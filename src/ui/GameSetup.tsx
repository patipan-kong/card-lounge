// Game detail and setup in one screen: what the game is about, its formats and, where the game allows it, the number
// of players. Play Now never comes here (A-55).
import { useState } from 'react'
import { number, t } from '../i18n/i18n'
import type { MessageId } from '../i18n/en'
import { PLAYER_COUNTS, type PlayerCount } from '../match/dynamic-config'
import { aboutMinutes } from '../profile/duration'
import { GAME_FORMATS, type AnyFormat, type GameId, type MatchConfig, type Speed } from '../profile/save'
import { FRIENDS, gameIcon } from './art'
import { Icon } from './Icon'
import { GAME_NAME } from './Overlays'

const GOAL: Record<GameId, MessageId> = {
  'crazy-eights': 'game.crazyEights.goal', 'sum-ten': 'game.sumTen.goal', 'old-maid': 'game.oldMaid.goal',
  president: 'game.president.goal', hearts: 'game.hearts.goal', 'hearts-deluxe': 'game.heartsDeluxe.goal',
}

export function GameSetup({ game, speed, initialFormat, initialPlayers, formatLength, onStart, onBack, onHowTo }: {
  game: GameId; speed: Speed; initialFormat: AnyFormat
  /** Only for games with a choice of player count. */
  initialPlayers?: PlayerCount
  formatLength: (format: AnyFormat) => string
  onStart: (config: MatchConfig) => void; onBack: () => void; onHowTo: () => void
}) {
  const [format, setFormat] = useState(initialFormat)
  const [players, setPlayers] = useState(initialPlayers)
  return (
    <div className="screen format-screen" data-game={game}>
      <img className="setup-friends" src={FRIENDS} alt="" draggable={false} />
      <div className="setup-panel">
        <header className="setup-head">
          <img className="setup-icon" src={gameIcon(game)} alt="" draggable={false} />
          <h1>{t(GAME_NAME[game])}</h1>
          <p className="setup-goal">{t(GOAL[game])}</p>
        </header>
        {players !== undefined && (
          <section className="setup-group">
            <h2><Icon name="friends" />{t('setup.players')}</h2>
            <div className="player-counts" role="radiogroup" aria-label={t('setup.players')}>
              {PLAYER_COUNTS.map(count => (
                <button key={count} type="button" role="radio" aria-checked={count === players} aria-label={t('setup.playerCount', { count })} data-players={count}
                  className={`choice ${count === players ? 'selected' : ''}`} onClick={() => setPlayers(count)}>
                  <span className="count-long">{t('setup.playerCount', { count })}</span><span className="count-short">{number(count)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="setup-group">
          <h2><Icon name="cards" />{t('format.title')}</h2>
          <div className="formats" role="radiogroup" aria-label={t('format.title')}>
            {GAME_FORMATS[game].map(option => (
              <button key={option} type="button" role="radio" aria-checked={option === format} data-format={option}
                className={`choice format ${option === format ? 'selected' : ''}`} onClick={() => setFormat(option)}>
                <span className="format-name">{t(`format.${option}`)}</span>
                <span className="format-rounds">{formatLength(option)}</span>
                <span className="format-minutes">{t('time.about', { minutes: aboutMinutes(game, option, speed, players) })}</span>
              </button>
            ))}
          </div>
        </section>
        <div className="screen-actions">
          <button type="button" className="primary hero" onClick={() => onStart({ game, format, ...(players ? { playerCount: players } : {}) })}>
            <span className="hero-label"><Icon name="play" />{t('format.start')}</span>
          </button>
          <button type="button" className="soft" onClick={onBack}><Icon name="back" />{t('common.back')}</button>
          <button type="button" className="soft" onClick={onHowTo}><Icon name="help" />{t('howto.title')}</button>
        </div>
      </div>
    </div>
  )
}
