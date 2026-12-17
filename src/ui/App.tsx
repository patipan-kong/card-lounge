import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react'
import { randomSeed } from '../core/rng'
import { ROUNDS } from '../games/crazy-eights/types'
import { RULES } from '../games/hearts/scoring'
import type { Format as HeartsFormat, Variant } from '../games/hearts/types'
import { ROUNDS as PRESIDENT_ROUNDS, type Format } from '../games/president/types'
import type { MessageId } from '../i18n/en'
import { loadCatalog } from '../i18n/catalogs'
import { automaticLanguage } from '../i18n/languages'
import { LanguageContext, number, setLanguage, signed, t, type Language } from '../i18n/i18n'
import { newHeartsMatch } from '../match/hearts'
import { newPresidentMatch } from '../match/president'
import { DEFAULT_CONFIG, ROUNDS as DYNAMIC_ROUNDS } from '../match/dynamic-config'
import { newOldMaidMatch } from '../match/old-maid'
import { newSumTenMatch } from '../match/sum-ten'
import { newSavedMatch } from '../match/session'
import { aboutMinutes, LOBBY_MINUTES } from '../profile/duration'
import { buyItem, equipItem, equippedAvatar, equippedBack, equippedPlace, equippedTable, markCollectionSeen, newItems, sourceOf, type ItemId } from '../profile/collection'
import { spendBreak } from '../profile/ad-breaks'
import { levelOf } from '../profile/economy'
import type { HumanAction } from '../profile/guidance'
import { configOf, dismissResult, homeAction, inProgress, isNewPlayer, matchData, recordStep, startMatch as startInSave, touched } from '../profile/journey'
import { useAdActive } from '../platform/ads'
import { platformLanguage, reportGameReady, usePageHidden, usePlatformState } from '../platform/bridge'
import { storageFailed as hasStorageFailed, useStorageFailure } from '../platform/storage'
import {
  DEFAULT_FORMAT, flushSave, GAME_FORMATS, getSave, saveWritable, isDynamicGame, updateSave,
  type AnyFormat, type AnyMatch, type GameId, type HeartsMatch, type LoadNotice, type MatchConfig, type OldMaidMatch, type PresidentMatch,
  type SavedMatch, type SaveData, type Speed, type StartSource, type SumTenMatch,
} from '../profile/save'
import { commit, forgetStart, markReady, track } from './analytics'
import { cardBack, FRIENDS, gameIcon, LOGO, placeStyle, portrait, preloadTable, tableStyle, toPortrait } from './art'
import { CardBack, CardFace, HumanPortrait } from './CardView'
import { Confirm, GAME_NAME, HowToPlay, Modal, Segmented } from './Overlays'
import { Collection, itemName, ProfilePlate, Records, TableGame } from './Progress'
import { GoalBalance, Missions, NextGoal, type MissionKind } from './Engagement'
import { useDailyReward } from './useDailyReward'
import { missionProgress } from '../profile/engagement'
import type { Goal } from '../profile/next-goal'
import { HeartsTable } from './HeartsTable'
import { PresidentTable } from './PresidentTable'
import { Table } from './Table'
import { SumTenTable } from './SumTenTable'
import { OldMaidTable } from './OldMaidTable'
import { GameSetup } from './GameSetup'
import { SoundSettings } from './TableParts'
import { Icon } from './Icon'
import { LanguageDialog, LanguageGlobe } from './LanguageDialog'
import { preloadSound, setMusic, sfx, unlockSound, updateSound } from './sound'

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
/** Lobby order (A-58): from approachable casual games to more strategic ones. GAME_IDS keeps the save order. */
const LOBBY_ORDER: readonly GameId[] = ['crazy-eights', 'sum-ten', 'old-maid', 'president', 'hearts', 'hearts-deluxe']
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

export function App({ initialLanguage, notice: initialNotice, historicalCoins = 0, openingBalance }: {
  initialLanguage: Language; notice: LoadNotice; historicalCoins?: number; openingBalance?: number
}) {
  const [language, setLanguageState] = useState(initialLanguage)
  setLanguage(language)
  const [screen, setScreen] = useState<Screen>('title')
  const [game, setGame] = useState<GameId>('crazy-eights')
  const [tableMatch, setTableMatch] = useState<AnyMatch | null>(null)
  const [tableKey, setTableKey] = useState(0)
  const [notice, setNotice] = useState<LoadNotice>(initialNotice)
  const [howTo, setHowTo] = useState<GameId | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const languageRequest = useRef(0)
  /** The items to mark as new while the Collection is open; null when it is closed. */
  const [collection, setCollection] = useState<readonly ItemId[] | null>(null)
  const [recordsOpen, setRecordsOpen] = useState(false)
  const [missionsOpen, setMissionsOpen] = useState(false)
  const [missionTab, setMissionTab] = useState<MissionKind>()
  const [dailyCoins, setDailyCoins] = useState(0)
  const [welcomeCoins, setWelcomeCoins] = useState(historicalCoins)
  const [confirmStart, setConfirmStart] = useState<MatchConfig | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const platform = usePlatformState()
  const hidden = usePageHidden()
  const adActive = useAdActive()
  const storageFailed = useStorageFailure()
  const save = getSave()
  const settings = save.profile.settings
  const visible = !platform.paused && !hidden && !adActive
  const showRewards = visible && screen === 'title' && !missionsOpen && !recordsOpen && !settingsOpen && !languageOpen && !collection && notice === 'none'
  const balance = useRef({ current: openingBalance ?? save.profile.coins, previous: openingBalance ?? save.profile.coins })
  const coins = save.profile.coins
  const previousBalance = coins > balance.current.current ? balance.current.current
    : coins < balance.current.current ? coins : balance.current.previous
  useEffect(() => { balance.current = { current: coins, previous: previousBalance } }, [coins, previousBalance])

  useDailyReward(visible, amount => { setDailyCoins(value => value + amount); refresh() })
  useEffect(() => {
    if (!showRewards || (!dailyCoins && !welcomeCoins)) return
    const timer = setTimeout(() => { setDailyCoins(0); setWelcomeCoins(0) }, 2700)
    return () => clearTimeout(timer)
  }, [showRewards, dailyCoins, welcomeCoins])

  useEffect(() => { reportGameReady(); markReady(); preloadSound() }, [])
  useEffect(() => setMusic(screen === 'table' ? 'gameplay' : 'lobby'), [screen])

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
  /** null: Automatic. Only the latest choice counts, and one whose catalog cannot be loaded changes nothing. */
  const changeLanguage = async (choice: Language | null) => {
    const request = ++languageRequest.current
    const next = choice ?? automaticLanguage(platformLanguage())
    if (!await loadCatalog(next) || request !== languageRequest.current) return
    setLanguageState(next)
    changeSettings({ language: choice })
  }
  const changeSpeed = (speed: Speed) => changeSettings({ speed })
  const changeSfx = (on: boolean) => {
    changeSettings({ sfx: on })
    updateSound()
    if (!on) return
    unlockSound() // a sample of what was switched on
    sfx('tap')
  }
  const changeMusic = (on: boolean) => {
    changeSettings({ music: on })
    updateSound()
    if (on) unlockSound()
  }

  const openCollection = () => {
    const { profile } = getSave()
    const fresh = newItems(profile)
    track(['collection_opened', { level: levelOf(profile.xp), coins: profile.coins, new_items: fresh.length }])
    setCollection(fresh)
    if (fresh.length) updateSave(markCollectionSeen, true)
  }
  const buy = (id: ItemId) => {
    const before = getSave(), after = buyItem(before, id), source = sourceOf(id)
    if (after === before || source.type !== 'coins') return
    commit(() => ({ save: after, events: [['item_purchased', { item: id, price: source.price, level: levelOf(after.profile.xp) }]] }), true)
    refresh()
  }
  const equip = (id: ItemId) => { updateSave(s => equipItem(s, id), true); refresh() }

  const recordMatch = (id: GameId, match: AnyMatch, meaningful: boolean, action: HumanAction | null) => {
    const before = getSave().profile.coins
    commit(s => recordStep(s, id, match, action, saveWritable() && !hasStorageFailed()), meaningful)
    if (getSave().profile.coins !== before) refresh()
  }

  const openMissions = (source: 'lobby' | 'next_goal', tab?: MissionKind) => {
    track(['missions_opened', { source, completed_count: missionProgress(getSave()).filter(mission => mission.paid).length }])
    setMissionTab(tab)
    setMissionsOpen(true)
  }
  const openGoal = (goal: Goal) => {
    track(['next_goal_clicked', { source: 'lobby', goal_type: goal.kind, goal_id: goal.kind === 'mission' ? goal.mission.id : goal.id }])
    if (goal.kind === 'mission') openMissions('next_goal', goal.mission.kind)
    else openCollection()
  }

  const openTable = (match: AnyMatch) => {
    setGame(match.state.game)
    setTableMatch(match)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const startMatch = ({ game: id, format, playerCount = DEFAULT_CONFIG.playerCount }: MatchConfig, source: StartSource) => {
    const seed = randomSeed(), avatar = equippedAvatar(getSave().profile)
    const match: AnyMatch = isHearts(id) ? newHeartsMatch(format as HeartsFormat, seed, id, avatar).match
      : id === 'old-maid' ? newOldMaidMatch({ format: dynamicFormat(format), playerCount }, seed, avatar)
      : id === 'sum-ten' ? newSumTenMatch({ format: dynamicFormat(format), playerCount }, seed, avatar)
      : id === 'president' ? newPresidentMatch(format as Format, seed, avatar).match : newSavedMatch(format as Format, seed, avatar).match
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
    // A summary or result reopened from the save is an old boundary: no ad follows it (A-66).
    updateSave(s => spendBreak(touched(s, next), next), true)
    openTable(getSave().matches[next]!)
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
    updateSave(s => dismissResult(s, game), true)
    setScreen('title')
  }

  const tableProps = {
    speed: settings.speed, language, sfx: settings.sfx, music: settings.music, externalPause: platform.paused || hidden || adActive,
    onSpeed: changeSpeed, onLanguage: () => setLanguageOpen(true), onSfx: changeSfx, onMusic: changeMusic, onLeave: leaveTable, onPlayAgain: (format: AnyFormat) => playAgain({ game, format }), onFinish: finishMatch,
  }

  let content
  if (screen === 'table' && tableMatch) {
    const tableGame = tableMatch.state.game
    const table = tableGame === 'hearts' || tableGame === 'hearts-deluxe'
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
    content = <TableGame.Provider value={tableGame}><HumanPortrait.Provider value={toPortrait(tableMatch.avatar ?? 'cat')}>{table}</HumanPortrait.Provider></TableGame.Provider>
  } else if (screen === 'format') {
    const last = save.profile.lastFormat[game]
    const initialPlayers = !isDynamicGame(game) ? undefined
      : (game === 'sum-ten' ? save.profile.sumTenPlayers : save.profile.oldMaidPlayers) ?? DEFAULT_CONFIG.playerCount
    content = <GameSetup game={game} speed={settings.speed} initialFormat={last && GAME_FORMATS[game].includes(last) ? last : DEFAULT_FORMAT[game]}
      initialPlayers={initialPlayers} formatLength={format => formatLength(game, format)}
      onStart={requestStart} onBack={() => setScreen('title')} onHowTo={() => setHowTo(game)} />
  } else {
    content = (
      <div className="screen title-screen">
        <div className="lobby-scene">
          <div className="lobby-group left" /><div className="lobby-group right" />
          <h1 className="logo"><img src={LOGO} alt={t('app.title')} draggable={false} /></h1>
          <p className="subtitle">{t('app.subtitle')}</p>
          <img className="lobby-friends" src={FRIENDS} alt="" draggable={false} />
          <img className="lobby-oliver" src={portrait('c1', 'happy')} alt="" draggable={false} />
          <button type="button" className="primary hero" data-mode={home.mode} onClick={playHome}>
            <span className="hero-face">
              <span className="hero-label"><Icon name="play" />{t(`home.${home.mode}`)}</span>
              <small>{home.mode === 'continue' ? `${t(GAME_NAME[home.config.game])} · ${resumeDetail(home.config.game, home.match)}` : configDetail(home.config, settings.speed)}</small>
            </span>
          </button>
        </div>
        <h2 className="choose">{t('home.choose')}</h2>
        <div className="goal-line">
          <NextGoal save={save} itemName={itemName} onOpen={openGoal} />
          <p className="version">{t('app.version', { version: __APP_VERSION__ })}</p>
        </div>
        {showRewards && (dailyCoins > 0 || welcomeCoins > 0) && (
          <div className="engagement-receipt" role="status">
            {dailyCoins > 0 && <span>{t('daily.reward', { coins: number(dailyCoins) })}</span>}
            {welcomeCoins > 0 && <span>{t('mission.reward', { coins: number(welcomeCoins) })}</span>}
          </div>
        )}
        <div className="game-tiles">
          {LOBBY_ORDER.map(id => {
            const saved = save.matches[id]
            const [from, to] = LOBBY_MINUTES[id]
            return (
              <section key={id} className={`game-tile ${saved ? 'has-saved' : ''}`} data-game={id}>
                <button type="button" className="tile-open" onClick={() => chooseGame(id)}>
                  <img className="tile-icon" src={gameIcon(id)} alt="" draggable={false} />
                  <span className="tile-name">{t(GAME_NAME[id])}</span>
                  <span className="tile-tagline">{t(TAGLINE[id])}</span>
                  <span className="tile-time"><Icon name="clock" />{t('time.range', { from, to })}</span>
                </button>
                {saved && (
                  <button type="button" className="resume" onClick={() => resume(id, 'tile')}>
                    {t(inProgress(saved) ? 'title.resume' : 'summary.results')}
                    <small>{resumeDetail(id, saved)}</small>
                  </button>
                )}
              </section>
            )
          })}
        </div>
        <ProfilePlate save={save} onOpen={openCollection} />
        <div className="lobby-buttons">
          <button type="button" className="round-button" aria-label={t('mission.title')} onClick={() => openMissions('lobby')}>
            <Icon name="checklist" /><span>{t('mission.title')}</span>
          </button>
          <button type="button" className="round-button records-button" aria-label={t('records.title')} onClick={() => setRecordsOpen(true)}><Icon name="trophy" /><span>{t('records.title')}</span></button>
          <button type="button" className="round-button settings-button" aria-label={t('settings.title')} onClick={() => setSettingsOpen(true)}><Icon name="gear" /><span>{t('settings.title')}</span></button>
          <button type="button" className="round-button language-button" aria-label={t('settings.language')} onClick={() => setLanguageOpen(true)}><LanguageGlobe /></button>
        </div>
      </div>
    )
  }

  const place = equippedPlace(save.profile), table = equippedTable(save.profile)
  useEffect(() => preloadTable(table), [table])
  // The lobby moves only while it is what the player sees: not under a dialog, a pause, a hidden page or an ad.
  const live = screen === 'title' && !settingsOpen && !languageOpen && !collection && !recordsOpen && !missionsOpen && notice === 'none' && !platform.paused && !hidden && !adActive

  return (
    <LanguageContext.Provider value={language}>
      <GoalBalance.Provider value={previousBalance}>
      {/* `inert`: while an ad is on its way or on screen, nothing here takes a press, a key or the focus. */}
      <div className="app" inert={adActive} data-screen={screen} data-game={screen === 'title' ? undefined : game} data-live={live || undefined} data-place={place} data-table={table}
        style={{ ...placeStyle(place), ...tableStyle(table), '--card-back': `url("${cardBack(equippedBack(save.profile))}")` } as CSSProperties}>
        <div className="lounge" aria-hidden="true">{screen === 'title' && <LobbyAmbience />}</div>
        {content}
        {settingsOpen && (
          <Modal title={t('settings.title')} onClose={() => setSettingsOpen(false)} className="settings">
            <Segmented label={t('settings.speed')} value={settings.speed} onChange={changeSpeed}
              options={[{ value: 'normal', label: t('speed.normal') }, { value: 'fast', label: t('speed.fast') }]} />
            <SoundSettings sfx={settings.sfx} music={settings.music} onSfx={changeSfx} onMusic={changeMusic} />
            <p className="note">{t('settings.music')}: <bdi>OatCog · Alex McCulloch</bdi></p>
          </Modal>
        )}
        {languageOpen && <LanguageDialog active={language} choice={settings.language} onChoose={choice => void changeLanguage(choice)} onClose={() => setLanguageOpen(false)} />}
        {collection && <Collection save={save} fresh={collection} onBuy={buy} onEquip={equip} onClose={() => setCollection(null)} />}
        {missionsOpen && <Missions save={save} order={LOBBY_ORDER} initial={missionTab} onClose={() => setMissionsOpen(false)} />}
        {recordsOpen && <Records save={save} order={LOBBY_ORDER} onClose={() => setRecordsOpen(false)} />}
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
      {adActive && <p className="ad-wait" role="status">{t('ad.wait')}</p>}
      </GoalBalance.Provider>
    </LanguageContext.Provider>
  )
}

/** Cards, sunlight and dust in the room behind the lobby (lobby-motion.css). Pure decoration. */
const LobbyAmbience = () => (
  <>
    <i className="sunlight" /><i className="dust" /><i className="dust" />
    <div className="lobby-card"><CardFace card="AH" /></div>
    <div className="lobby-card"><CardFace card="QS" /></div>
    <div className="lobby-card"><CardBack /></div>
    <div className="lobby-card"><CardBack /></div>
  </>
)

function formatLength(game: GameId, format: AnyFormat): string {
  if (game === 'hearts-deluxe') return t('format.toThreshold', { target: signed(RULES[game].target(format as HeartsFormat)!) })
  const count = totalRounds(game, format)
  if (count === null) return t('format.toHundred')
  return t(game === 'hearts' ? 'format.hands' : 'format.rounds', { count })
}
