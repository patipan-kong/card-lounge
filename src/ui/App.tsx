import { useEffect, useReducer, useState } from 'react'
import { randomSeed } from '../core/rng'
import { ROUNDS } from '../games/crazy-eights/types'
import { RULES } from '../games/hearts/scoring'
import type { Format as HeartsFormat, Variant } from '../games/hearts/types'
import { ROUNDS as PRESIDENT_ROUNDS, type Format } from '../games/president/types'
import type { MessageId } from '../i18n/en'
import { LanguageContext, setLanguage, signed, t, type Language } from '../i18n/i18n'
import { newHeartsMatch } from '../match/hearts'
import { newPresidentMatch } from '../match/president'
import { DEFAULT_CONFIG, ROUNDS as DYNAMIC_ROUNDS, type PlayerCount } from '../match/dynamic-config'
import { newOldMaidMatch } from '../match/old-maid'
import { newSumTenMatch } from '../match/sum-ten'
import { newSavedMatch } from '../match/session'
import { reportGameReady, usePageHidden, usePlatformState } from '../platform/bridge'
import { useStorageFailure } from '../platform/storage'
import {
  DEFAULT_FORMAT, flushSave, GAME_FORMATS, GAME_IDS, getSave, isDynamicGame, updateSave,
  type AnyFormat, type AnyMatch, type GameId, type HeartsMatch, type LoadNotice, type OldMaidMatch, type PresidentMatch,
  type SavedMatch, type SaveData, type Speed, type SumTenMatch,
} from '../profile/save'
import { CardFace } from './CardView'
import { Confirm, GAME_NAME, HowToPlay, Modal, Segmented } from './Overlays'
import { HeartsTable } from './HeartsTable'
import { PresidentTable } from './PresidentTable'
import { Table } from './Table'
import { SumTenTable } from './SumTenTable'
import { OldMaidTable } from './OldMaidTable'
import { DynamicGameSetup } from './DynamicGameSetup'

type Screen = 'title' | 'format' | 'table'
declare const __APP_VERSION__: string

const isHearts = (game: GameId): game is Variant => game === 'hearts' || game === 'hearts-deluxe'
/** Sum Ten and Old Maid formats; anything else falls back to their default. */
const dynamicFormat = (format: AnyFormat | undefined) => format === 'extended' ? format : DEFAULT_CONFIG.format
/** Rounds (Hearts: hands) per format; null for Hearts Classic and Hearts Deluxe, which play to a score. */
const totalRounds = (game: GameId, format: AnyFormat): number | null =>
  isHearts(game) ? RULES[game].totalHands(format as HeartsFormat)
    : isDynamicGame(game) ? DYNAMIC_ROUNDS[dynamicFormat(format)]
      : (game === 'president' ? PRESIDENT_ROUNDS : ROUNDS)[format as Format]
const TAGLINE: Record<GameId, MessageId> = {
  'crazy-eights': 'game.crazyEights.tagline', president: 'game.president.tagline', hearts: 'game.hearts.tagline', 'hearts-deluxe': 'game.heartsDeluxe.tagline',
  'sum-ten': 'game.sumTen.tagline', 'old-maid': 'game.oldMaid.tagline',
}
const ABANDON_BODY: Record<GameId, MessageId> = {
  'crazy-eights': 'confirm.abandon.body', president: 'confirm.abandon.bodyPresident', hearts: 'confirm.abandon.bodyHearts', 'hearts-deluxe': 'confirm.abandon.bodyHeartsDeluxe',
  'sum-ten': 'confirm.abandon.bodySumTen', 'old-maid': 'confirm.abandon.bodyOldMaid',
}

function resumeDetail(game: GameId, match: AnyMatch): string {
  const format = t(`format.${match.format}`)
  const total = totalRounds(game, match.format)
  const number = match.state.round.number
  if (!isHearts(game)) return t('title.resumeDetail', { format, round: number, total: total! })
  return total === null ? t('title.resumeDetailClassic', { format, hand: number }) : t('title.resumeDetailHand', { format, hand: number, total })
}

const withMatch = (save: SaveData, game: GameId, match: AnyMatch | undefined): SaveData => {
  const matches: Record<string, AnyMatch | undefined> = { ...save.matches }
  if (match) matches[game] = match
  else delete matches[game]
  return { ...save, matches: matches as SaveData['matches'] }
}

const inProgress = (match: AnyMatch | undefined) => !!match && match.state.phase !== 'matchOver'

export function App({ initialLanguage, notice: initialNotice }: { initialLanguage: Language; notice: LoadNotice }) {
  const [language, setLanguageState] = useState(initialLanguage)
  setLanguage(language)
  const [screen, setScreen] = useState<Screen>('title')
  const [game, setGame] = useState<GameId>('crazy-eights')
  const [tableMatch, setTableMatch] = useState<AnyMatch | null>(null)
  const [tableKey, setTableKey] = useState(0)
  const [notice, setNotice] = useState<LoadNotice>(initialNotice)
  const [howTo, setHowTo] = useState<GameId | null>(null)
  const [confirmStart, setConfirmStart] = useState<{ format: AnyFormat; playerCount?: PlayerCount } | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const platform = usePlatformState()
  const hidden = usePageHidden()
  const storageFailed = useStorageFailure()
  const save = getSave()
  const settings = save.profile.settings

  useEffect(() => { reportGameReady() }, [])

  // Meaningful moments to write storage: the page being hidden or closed, and a platform pause.
  useEffect(() => {
    const onHide = () => { if (document.hidden) flushSave() }
    window.addEventListener('pagehide', flushSave)
    document.addEventListener('visibilitychange', onHide)
    return () => { window.removeEventListener('pagehide', flushSave); document.removeEventListener('visibilitychange', onHide) }
  }, [])
  useEffect(() => { if (platform.paused) flushSave() }, [platform.paused])

  const changeSettings = (change: Partial<SaveData['profile']['settings']>) => {
    updateSave(s => ({ ...s, profile: { ...s.profile, settings: { ...s.profile.settings, ...change } } }), true)
    refresh()
  }
  const changeLanguage = (next: Language) => { setLanguageState(next); changeSettings({ language: next }) }
  const changeSpeed = (speed: Speed) => changeSettings({ speed })

  const startMatch = (format: AnyFormat, playerCount: PlayerCount = DEFAULT_CONFIG.playerCount) => {
    const seed = randomSeed()
    const match: AnyMatch = isHearts(game) ? newHeartsMatch(format as HeartsFormat, seed, game).match
      : game === 'old-maid' ? newOldMaidMatch({ format: dynamicFormat(format), playerCount }, seed)
      : game === 'sum-ten' ? newSumTenMatch({ format: dynamicFormat(format), playerCount }, seed)
      : game === 'president' ? newPresidentMatch(format as Format, seed).match : newSavedMatch(format as Format, seed).match
    // Confirming a new match over one in progress abandons it (A-29); Records arrive on Day 8.
    updateSave(s => withMatch({ ...s, profile: { ...s.profile, lastFormat: { ...s.profile.lastFormat, [game]: match.format },
      ...(game === 'sum-ten' ? { sumTenPlayers: playerCount } : game === 'old-maid' ? { oldMaidPlayers: playerCount } : {}) } }, game, match), true)
    setConfirmStart(null)
    setTableMatch(match)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const requestStart = (format: AnyFormat, playerCount?: PlayerCount) => {
    if (inProgress(getSave().matches[game])) setConfirmStart({ format, playerCount })
    else startMatch(format, playerCount)
  }

  const chooseGame = (next: GameId) => { setGame(next); setScreen('format') }
  const resume = (next: GameId) => {
    const saved = getSave().matches[next]
    if (!saved) return
    setGame(next)
    setTableMatch(saved)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const leaveTable = () => { flushSave(); setScreen('title') }
  const finishMatch = () => { updateSave(s => withMatch(s, game, undefined), true); setScreen('title') }

  const tableProps = {
    speed: settings.speed, language, externalPause: platform.paused || hidden,
    onSpeed: changeSpeed, onLanguage: changeLanguage, onLeave: leaveTable, onPlayAgain: startMatch, onFinish: finishMatch,
  }

  let content
  if (screen === 'table' && tableMatch) {
    const tableGame = tableMatch.state.game
    content = tableGame === 'hearts' || tableGame === 'hearts-deluxe'
      ? <HeartsTable key={tableKey} initial={tableMatch as HeartsMatch} {...tableProps}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, tableGame, match), meaningful)} />
      : tableGame === 'old-maid'
      ? <OldMaidTable key={tableKey} initial={tableMatch as OldMaidMatch} {...tableProps}
        onPlayAgain={config => startMatch(config.format, config.playerCount)}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, 'old-maid', match), meaningful)} />
      : tableGame === 'sum-ten'
      ? <SumTenTable key={tableKey} initial={tableMatch as SumTenMatch} {...tableProps}
        onPlayAgain={config => startMatch(config.format, config.playerCount)}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, 'sum-ten', match), meaningful)} />
      : tableMatch.state.game === 'president'
      ? <PresidentTable key={tableKey} initial={tableMatch as PresidentMatch} {...tableProps}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, 'president', match), meaningful)} />
      : <Table key={tableKey} initial={tableMatch as SavedMatch} {...tableProps}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, 'crazy-eights', match), meaningful)} />
  } else if (screen === 'format') {
    content = isDynamicGame(game)
      ? <DynamicGameSetup name={t(GAME_NAME[game])} initial={{ format: dynamicFormat(save.profile.lastFormat[game]),
        playerCount: (game === 'sum-ten' ? save.profile.sumTenPlayers : save.profile.oldMaidPlayers) ?? DEFAULT_CONFIG.playerCount }}
        onStart={config => requestStart(config.format, config.playerCount)} onBack={() => setScreen('title')} onHowTo={() => setHowTo(game)} />
      : <FormatSelect game={game} initial={save.profile.lastFormat[game] ?? DEFAULT_FORMAT[game]} onStart={requestStart}
      onBack={() => setScreen('title')} onHowTo={() => setHowTo(game)} />
  } else {
    content = (
      <div className="screen title-screen">
        <div className="title-cards" aria-hidden="true">
          <CardFace card="8S" /><CardFace card="AH" /><CardFace card="KC" /><CardFace card="2D" />
        </div>
        <h1>{t('app.title')}</h1>
        <p className="subtitle">{t('app.subtitle')}</p>
        <div className="game-tiles">
          {GAME_IDS.map(id => {
            const saved = save.matches[id]
            return (
              <section key={id} className="game-tile" data-game={id}>
                <h2>{t(GAME_NAME[id])}</h2>
                <p>{t(TAGLINE[id])}</p>
                <div className="tile-actions">
                  {saved && (
                    <button type="button" className="primary resume" onClick={() => resume(id)}>
                      {t('title.resume')}
                      <small>{resumeDetail(id, saved)}</small>
                    </button>
                  )}
                  <button type="button" className={saved ? '' : 'primary'} onClick={() => chooseGame(id)}>{t('title.newMatch')}</button>
                  <button type="button" className="link" onClick={() => setHowTo(id)}>{t('howto.title')}</button>
                </div>
              </section>
            )
          })}
        </div>
        <div className="settings">
          <Segmented label={t('settings.language')} value={language} onChange={changeLanguage}
            options={[{ value: 'en', label: 'English' }, { value: 'th', label: 'ไทย' }]} />
          <Segmented label={t('settings.speed')} value={settings.speed} onChange={changeSpeed}
            options={[{ value: 'normal', label: t('speed.normal') }, { value: 'fast', label: t('speed.fast') }]} />
        </div>
        <p className="version">{t('app.version', { version: __APP_VERSION__ })}</p>
      </div>
    )
  }

  return (
    <LanguageContext.Provider value={language}>
      <div className="app" data-screen={screen} data-game={screen === 'title' ? undefined : game}>
        {content}
        {storageFailed && <div className="banner" role="status">{t('notice.storage')}</div>}
        {howTo && <HowToPlay game={howTo} onClose={() => setHowTo(null)} />}
        {confirmStart && (
          <Confirm title={t('confirm.abandon.title')} body={t(ABANDON_BODY[game])} ok={t('confirm.abandon.ok')}
            onOk={() => startMatch(confirmStart.format, confirmStart.playerCount)} onCancel={() => setConfirmStart(null)} />
        )}
        {notice !== 'none' && (
          <Modal title={t('app.title')} onClose={() => setNotice('none')}>
            <p>{t(`notice.${notice}`)}</p>
            <div className="modal-actions"><button type="button" className="primary" onClick={() => setNotice('none')}>{t('common.ok')}</button></div>
          </Modal>
        )}
      </div>
    </LanguageContext.Provider>
  )
}

function FormatSelect({ game, initial, onStart, onBack, onHowTo }: {
  game: GameId; initial: AnyFormat; onStart: (format: AnyFormat) => void; onBack: () => void; onHowTo: () => void
}) {
  const formats = GAME_FORMATS[game]
  const [format, setFormat] = useState<AnyFormat>(formats.includes(initial) ? initial : DEFAULT_FORMAT[game])
  return (
    <div className="screen format-screen">
      <h1>{t(GAME_NAME[game])}</h1>
      <h2>{t('format.title')}</h2>
      <div className="formats" role="radiogroup" aria-label={t('format.title')}>
        {formats.map(option => (
          <button key={option} type="button" role="radio" aria-checked={option === format} data-format={option}
            className={`format ${option === format ? 'selected' : ''}`} onClick={() => setFormat(option)}>
            <span className="format-name">{t(`format.${option}`)}</span>
            <span className="format-rounds">{formatLength(game, option)}</span>
          </button>
        ))}
      </div>
      <div className="screen-actions">
        <button type="button" onClick={onBack}>{t('common.back')}</button>
        <button type="button" className="link" onClick={onHowTo}>{t('howto.title')}</button>
        <button type="button" className="primary" onClick={() => onStart(format)}>{t('format.start')}</button>
      </div>
    </div>
  )
}

function formatLength(game: GameId, format: AnyFormat): string {
  if (game === 'hearts-deluxe') return t('format.toThreshold', { target: signed(RULES[game].target(format as HeartsFormat)!) })
  const count = totalRounds(game, format)
  if (count === null) return t('format.toHundred')
  return t(game === 'hearts' ? 'format.hands' : 'format.rounds', { count })
}
