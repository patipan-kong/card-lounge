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
import { aboutMinutes, minutesRange } from '../profile/duration'
import type { HumanAction } from '../profile/guidance'
import { configOf, homeAction, inProgress, isNewPlayer, matchData, recordStep, startMatch as startInSave, touched, withMatch, type JourneyEvent } from '../profile/journey'
import { reportGameReady, usePageHidden, usePlatformState } from '../platform/bridge'
import { useStorageFailure } from '../platform/storage'
import {
  DEFAULT_FORMAT, flushSave, GAME_FORMATS, GAME_IDS, getSave, isDynamicGame, updateSave,
  type AnyFormat, type AnyMatch, type GameId, type HeartsMatch, type LoadNotice, type MatchConfig, type OldMaidMatch, type PresidentMatch,
  type SavedMatch, type SaveData, type Speed, type StartSource, type SumTenMatch,
} from '../profile/save'
import { forgetStart, markReady, track } from './analytics'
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

/** "Old Maid · Standard · 5 players · about 9 min" */
function configDetail({ game, format, playerCount }: MatchConfig, speed: Speed): string {
  return [t(GAME_NAME[game]), t(`format.${format}`), ...(playerCount ? [t('setup.playerCount', { count: playerCount })] : []),
    t('time.about', { minutes: aboutMinutes(game, format, speed, playerCount) })].join(' · ')
}

function durationLabel(game: GameId, speed: Speed, playerCount?: PlayerCount): string {
  const [from, to] = minutesRange(game, speed, playerCount)
  return from === to ? t('time.about', { minutes: from }) : t('time.range', { from, to })
}

export function App({ initialLanguage, notice: initialNotice }: { initialLanguage: Language; notice: LoadNotice }) {
  const [language, setLanguageState] = useState(initialLanguage)
  setLanguage(language)
  const [screen, setScreen] = useState<Screen>('title')
  const [game, setGame] = useState<GameId>('crazy-eights')
  const [tableMatch, setTableMatch] = useState<AnyMatch | null>(null)
  const [tableKey, setTableKey] = useState(0)
  const [notice, setNotice] = useState<LoadNotice>(initialNotice)
  const [howTo, setHowTo] = useState<GameId | null>(null)
  const [confirmStart, setConfirmStart] = useState<MatchConfig | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const platform = usePlatformState()
  const hidden = usePageHidden()
  const storageFailed = useStorageFailure()
  const save = getSave()
  const settings = save.profile.settings

  useEffect(() => { reportGameReady(); markReady() }, [])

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

  /** Applies a pure step over the save, then reports what it stood for. */
  const commit = (step: (save: SaveData) => { save: SaveData; events: JourneyEvent[] }, meaningful: boolean) => {
    const { save: next, events } = step(getSave())
    updateSave(() => next, meaningful)
    track(...events)
  }
  const recordMatch = (id: GameId, match: AnyMatch, meaningful: boolean, action: HumanAction | null) =>
    commit(s => recordStep(s, id, match, action), meaningful)

  const openTable = (match: AnyMatch) => {
    setGame(match.state.game)
    setTableMatch(match)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const startMatch = ({ game: id, format, playerCount = DEFAULT_CONFIG.playerCount }: MatchConfig, source: StartSource) => {
    const seed = randomSeed()
    const match: AnyMatch = isHearts(id) ? newHeartsMatch(format as HeartsFormat, seed, id).match
      : id === 'old-maid' ? newOldMaidMatch({ format: dynamicFormat(format), playerCount }, seed)
      : id === 'sum-ten' ? newSumTenMatch({ format: dynamicFormat(format), playerCount }, seed)
      : id === 'president' ? newPresidentMatch(format as Format, seed).match : newSavedMatch(format as Format, seed).match
    // Confirming a new match over one in progress abandons it (A-29).
    commit(s => startInSave(s, match, source), true)
    setConfirmStart(null)
    openTable(match)
  }

  const requestStart = (config: MatchConfig) => {
    if (inProgress(getSave().matches[config.game])) setConfirmStart(config)
    else startMatch(config, 'setup')
  }

  const chooseGame = (next: GameId) => {
    track(['game_selected', { game: next, has_saved: inProgress(getSave().matches[next]) }])
    setGame(next)
    setScreen('format')
  }
  const resume = (next: GameId, source: 'play_now' | 'tile') => {
    const saved = getSave().matches[next]
    if (!saved) return
    forgetStart()
    if (inProgress(saved)) track(['match_resumed', { ...matchData(getSave(), configOf(saved)), source, round: saved.state.round.number }])
    updateSave(s => touched(s, next), true)
    openTable(saved)
  }

  const home = homeAction(save)
  const playHome = () => {
    const current = homeAction(getSave())
    track(['play_now_clicked', { ...matchData(getSave(), current.config), mode: current.mode, new_player: isNewPlayer(getSave()) }])
    if (current.mode === 'continue') resume(current.config.game, 'play_now')
    else startMatch(current.config, current.mode === 'new' ? 'play_now' : 'home_again')
  }
  const playAgain = (config: MatchConfig) => {
    track(['play_again_clicked', matchData(getSave(), config)])
    startMatch(config, 'results')
  }

  const leaveTable = () => {
    const match = getSave().matches[game]
    if (inProgress(match)) track(['match_left', { ...matchData(getSave(), configOf(match)), round: match.state.round.number }])
    forgetStart()
    flushSave()
    setScreen('title')
  }
  const finishMatch = () => {
    // A match finished in an older version has no `lastCompleted` yet; Play Again still needs its configuration.
    const match = getSave().matches[game]
    updateSave(s => withMatch(match ? { ...s, profile: { ...s.profile, lastCompleted: configOf(match) } } : s, game, undefined), true)
    setScreen('title')
  }

  const tableProps = {
    speed: settings.speed, language, externalPause: platform.paused || hidden,
    onSpeed: changeSpeed, onLanguage: changeLanguage, onLeave: leaveTable, onPlayAgain: (format: AnyFormat) => playAgain({ game, format }), onFinish: finishMatch,
  }

  let content
  if (screen === 'table' && tableMatch) {
    const tableGame = tableMatch.state.game
    content = tableGame === 'hearts' || tableGame === 'hearts-deluxe'
      ? <HeartsTable key={tableKey} initial={tableMatch as HeartsMatch} {...tableProps}
        onChange={(match, meaningful, action) => recordMatch(tableGame, match, meaningful, action)} />
      : tableGame === 'old-maid'
      ? <OldMaidTable key={tableKey} initial={tableMatch as OldMaidMatch} {...tableProps}
        onPlayAgain={config => playAgain({ game: 'old-maid', ...config })}
        onChange={(match, meaningful, action) => recordMatch('old-maid', match, meaningful, action)} />
      : tableGame === 'sum-ten'
      ? <SumTenTable key={tableKey} initial={tableMatch as SumTenMatch} {...tableProps}
        onPlayAgain={config => playAgain({ game: 'sum-ten', ...config })}
        onChange={(match, meaningful, action) => recordMatch('sum-ten', match, meaningful, action)} />
      : tableMatch.state.game === 'president'
      ? <PresidentTable key={tableKey} initial={tableMatch as PresidentMatch} {...tableProps}
        onChange={(match, meaningful, action) => recordMatch('president', match, meaningful, action)} />
      : <Table key={tableKey} initial={tableMatch as SavedMatch} {...tableProps}
        onChange={(match, meaningful, action) => recordMatch('crazy-eights', match, meaningful, action)} />
  } else if (screen === 'format') {
    content = isDynamicGame(game)
      ? <DynamicGameSetup game={game} speed={settings.speed} name={t(GAME_NAME[game])} initial={{ format: dynamicFormat(save.profile.lastFormat[game]),
        playerCount: (game === 'sum-ten' ? save.profile.sumTenPlayers : save.profile.oldMaidPlayers) ?? DEFAULT_CONFIG.playerCount }}
        onStart={config => requestStart({ game, ...config })} onBack={() => setScreen('title')} onHowTo={() => setHowTo(game)} />
      : <FormatSelect game={game} speed={settings.speed} initial={save.profile.lastFormat[game] ?? DEFAULT_FORMAT[game]} onStart={format => requestStart({ game, format })}
      onBack={() => setScreen('title')} onHowTo={() => setHowTo(game)} />
  } else {
    content = (
      <div className="screen title-screen">
        <div className="title-cards" aria-hidden="true">
          <CardFace card="8S" /><CardFace card="AH" /><CardFace card="KC" /><CardFace card="2D" />
        </div>
        <h1>{t('app.title')}</h1>
        <p className="subtitle">{t('app.subtitle')}</p>
        <button type="button" className="primary hero" data-mode={home.mode} onClick={playHome}>
          <span className="hero-label">{t(`home.${home.mode}`)}</span>
          <small>{home.mode === 'continue' ? `${t(GAME_NAME[home.config.game])} · ${resumeDetail(home.config.game, home.match)}` : configDetail(home.config, settings.speed)}</small>
        </button>
        <p className="choose">{t('home.choose')}</p>
        <div className="game-tiles">
          {GAME_IDS.map(id => {
            const saved = save.matches[id]
            return (
              <section key={id} className="game-tile" data-game={id}>
                <h2>{t(GAME_NAME[id])}</h2>
                <p>{t(TAGLINE[id])}</p>
                <span className="tile-time">{durationLabel(id, settings.speed, id === 'sum-ten' ? save.profile.sumTenPlayers : id === 'old-maid' ? save.profile.oldMaidPlayers : undefined)}</span>
                <div className="tile-actions">
                  {saved && (
                    <button type="button" className="resume" onClick={() => resume(id, 'tile')}>
                      {t(inProgress(saved) ? 'title.resume' : 'summary.results')}
                      <small>{resumeDetail(id, saved)}</small>
                    </button>
                  )}
                  <button type="button" onClick={() => chooseGame(id)}>{t('title.newMatch')}</button>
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
            onOk={() => startMatch(confirmStart, 'setup')} onCancel={() => setConfirmStart(null)} />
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

function FormatSelect({ game, speed, initial, onStart, onBack, onHowTo }: {
  game: GameId; speed: Speed; initial: AnyFormat; onStart: (format: AnyFormat) => void; onBack: () => void; onHowTo: () => void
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
            <span className="format-minutes">{t('time.about', { minutes: aboutMinutes(game, option, speed) })}</span>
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
