// Game detail and setup in one screen: what the game is about, its formats and, where the game allows it, the number
// of players. Play Now never comes here (A-55).
import { useState, type CSSProperties } from 'react'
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

/** A hand of cards that grows with the length of the match: a quick single card, a fan of three or five, and Classic's star. */
const FAN: Partial<Record<AnyFormat, number[]>> = { quick: [8], standard: [-18, 0, 18], extended: [-34, -17, 0, 17, 34], classic: [-14, 0, 14] }
const FormatArt = ({ format }: { format: AnyFormat }) => (
  <svg className="format-art" viewBox="0 0 72 44" aria-hidden="true">
    {format === 'quick' && <path d="M8 14h15M3 23h17M9 32h12" stroke="var(--g2)" strokeWidth="3.500" strokeLinecap="round" />}
    {FAN[format]!.map((angle, index) => (
      <g key={angle} className="fan-card" style={{ '--a': `${angle}deg` } as CSSProperties}>
        <rect x="26" y="5" width="20" height="28" rx="4" fill={index % 2 ? 'var(--g1)' : 'var(--g2)'} stroke="#fff" strokeWidth="2.500" />
        <path d="m36 12 5 7-5 7-5-7Z" fill="#fff" opacity="0.85" />
      </g>
    ))}
    {format === 'classic' && <path d="m36 9 4 8.300 9 1.200-6.600 6.300 1.700 9L36 29.400l-8.100 4.400 1.700-9L23 18.500l9-1.200Z" fill="#ffc32e" stroke="#8a4a00" strokeWidth="2" strokeLinejoin="round" />}
  </svg>
)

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
                <FormatArt format={option} />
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
