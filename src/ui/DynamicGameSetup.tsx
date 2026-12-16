import { useState } from 'react'
import { FORMATS, PLAYER_COUNTS, ROUNDS, type Config } from '../match/dynamic-config'
import { number, t } from '../i18n/i18n'
import { aboutMinutes } from '../profile/duration'
import type { GameId, Speed } from '../profile/save'
import { Segmented } from './Overlays'

export function DynamicGameSetup({ game, speed, name, initial, onStart, onBack, onHowTo }: {
  game: GameId; speed: Speed; name: string; initial: Config; onStart: (config: Config) => void; onBack: () => void; onHowTo: () => void
}) {
  const [config, setConfig] = useState(initial)
  return (
    <div className="screen format-screen">
      <h1>{name}</h1>
      <Segmented label={t('setup.players')} value={String(config.playerCount)} options={PLAYER_COUNTS.map(count => ({
        value: String(count), label: number(count),
      }))} onChange={value => {
        const playerCount = PLAYER_COUNTS.find(count => String(count) === value)
        if (playerCount) setConfig(current => ({ ...current, playerCount }))
      }} />
      <h2>{t('format.title')}</h2>
      <div className="formats" role="radiogroup" aria-label={t('format.title')}>
        {FORMATS.map(format => (
          <button key={format} type="button" role="radio" aria-checked={config.format === format} data-format={format}
            className={`format ${config.format === format ? 'selected' : ''}`}
            onClick={() => setConfig(current => ({ ...current, format }))}>
            <span className="format-name">{t(`format.${format}`)}</span>
            <span className="format-rounds">{t('format.rounds', { count: ROUNDS[format] })}</span>
            <span className="format-minutes">{t('time.about', { minutes: aboutMinutes(game, format, speed, config.playerCount) })}</span>
          </button>
        ))}
      </div>
      <div className="screen-actions">
        <button type="button" onClick={onBack}>{t('common.back')}</button>
        <button type="button" className="link" onClick={onHowTo}>{t('howto.title')}</button>
        <button type="button" className="primary" onClick={() => onStart(config)}>{t('format.start')}</button>
      </div>
    </div>
  )
}
