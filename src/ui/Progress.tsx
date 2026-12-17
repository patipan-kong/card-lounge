// Progression on screen (V0.6.0): the player's plate in the lobby, what a round or match paid, the Collection and the
// Records. Everything is read from the save; payments themselves are made in profile/settlement.ts.
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties } from 'react'
import { NextGoal } from './Engagement'
import { number, signed, t } from '../i18n/i18n'
import { useAdActive } from '../platform/ads'
import { useStorageFailure } from '../platform/storage'
import type { MessageId } from '../i18n/en'
import { CHARACTER_NAMES } from '../profile/characters'
import { equippedAvatar, isCardBackId, isEquipped, isPlaceId, isTableId, ITEMS, newItems, owns, slotOf, sourceOf, type CardBackId, type ItemId, type PlaceId, type Slot, type TableId } from '../profile/collection'
import { doubleOffer } from '../profile/ad-breaks'
import { levelOf, levelStart } from '../profile/economy'
import { averagePlace, BEST_SCORE, overall, playedIn, recordOf } from '../profile/records'
import { ART_PENDING, isAvailable } from '../profile/pending-art'
import { GAME_FORMATS, getSave, type GameId, type SaveData } from '../profile/save'
import { canDouble, offerShown, watchToDouble } from './ad-flow'
import { cardBack, gameIcon, placeThumb, tableArt, toPortrait } from './art'
import { Avatar } from './CardView'
import { Coin, Coins } from './Coins'
import { Icon } from './Icon'
import { GAME_NAME, Modal } from './Overlays'

/** The game at the table, for the parts shared by all tables. */
export const TableGame = createContext<GameId | null>(null)

const BACK_NAME: Record<CardBackId, MessageId> = {
  'royal-lounge': 'item.royalLounge', 'cat-paw': 'item.catPaw', 'cafe-latte': 'item.cafeLatte', 'cherry-blossom': 'item.cherryBlossom',
  'ocean-wave': 'item.oceanWave', starlight: 'item.starlight',
  'matcha-garden': 'item.matchaGarden', 'palm-breeze': 'item.palmBreeze', snowflake: 'item.snowflake', aurora: 'item.aurora',
}
const PLACE_NAME: Record<PlaceId, MessageId> = {
  'cozy-cafe': 'place.cozyCafe', 'sakura-cafe': 'place.sakuraCafe', 'beach-club': 'place.beachClub', 'mountain-lodge': 'place.mountainLodge',
  'starlight-rooftop': 'place.starlightRooftop', 'magic-library': 'place.magicLibrary', 'aurora-lounge': 'place.auroraLounge',
}
const TABLE_NAME: Record<TableId, MessageId> = {
  'cafe-oak': 'tabletop.cafeOak', walnut: 'tabletop.walnut', 'picnic-gingham': 'tabletop.picnicGingham', 'blue-mosaic': 'tabletop.blueMosaic', 'moonlit-marble': 'tabletop.moonlitMarble',
}
const TAB_NAME: Record<Slot, MessageId> = { cardBack: 'collection.backs', avatar: 'collection.avatars', place: 'collection.places', table: 'collection.tables' }
const TAB_NOTE: Record<Slot, MessageId> = { cardBack: 'collection.backNote', avatar: 'collection.avatarNote', place: 'collection.placeNote', table: 'collection.tableNote' }
const UNLOCKED: Record<Slot, MessageId> = { cardBack: 'reward.unlocked', avatar: 'reward.unlockedAvatar', place: 'reward.unlockedPlace', table: 'reward.unlockedTable' }
export const itemName = (id: ItemId) => isCardBackId(id) ? t(BACK_NAME[id]) : isPlaceId(id) ? t(PLACE_NAME[id]) : isTableId(id) ? t(TABLE_NAME[id]) : id === 'cat' ? t('item.cat') : CHARACTER_NAMES[id]

/** The lobby's way into the Collection: the player's avatar, level, progress to the next level and Coins. */
export function ProfilePlate({ save, onOpen }: { save: SaveData; onOpen: () => void }) {
  const { xp, coins } = save.profile
  const level = levelOf(xp)
  const from = levelStart(level), to = levelStart(level + 1)
  const fresh = newItems(save.profile).length > 0
  const label = [t('collection.title'), t('profile.level', { level: number(level) }), t('profile.xp', { xp: number(xp - from), next: number(to - from) }),
    t('profile.coins', { count: number(coins) }), ...(fresh ? [t('collection.new')] : [])].join(', ')
  return (
    <button type="button" className="profile-plate" onClick={onOpen} aria-label={label}>
      <Avatar id={toPortrait(equippedAvatar(save.profile))} mood="happy" />
      <span className="plate-text">
        <span className="plate-top"><b>{t('profile.level', { level: number(level) })}</b><span className="coins"><Coin />{number(coins)}</span></span>
        <span className="xp-bar"><i style={{ width: `${(xp - from) / (to - from) * 100}%` }} /></span>
        <span className="plate-link"><Icon name="cards" />{t('collection.title')}</span>
      </span>
      {fresh && <span className="new-dot" />}
    </button>
  )
}

const LevelUp = ({ level, unlocked = [] }: { level: number; unlocked?: ItemId[] }) => (
  <p className="level-up">
    <b>{t('reward.levelUp', { level: number(level) })}</b>
    {unlocked.map(id => <span key={id}>{t(UNLOCKED[slotOf(id)], { item: itemName(id) })}</span>)}
  </p>
)

function useTableMatch() {
  const game = useContext(TableGame)
  return game ? getSave().matches[game] : undefined
}

/** Under a round's headline: the XP it paid, and a level it reached. The last round's level waits for the match results. */
export function RoundReward() {
  const match = useTableMatch(), last = match?.earned?.last
  if (!last?.xp) return null
  return (
    <div className="reward">
      <span className="xp-gain">{t('reward.xp', { xp: number(last.xp) })}</span>
      {!match!.matchRewarded && last.levels > 0 && <LevelUp level={match!.earned!.level} unlocked={last.unlocked} />}
    </div>
  )
}

/** Under the result: everything this match paid. It comes from the saved summary, so a reload shows the same. */
export function MatchReward() {
  const match = useTableMatch(), earned = match?.earned
  if (!match || !earned) return <NextGoal save={getSave()} itemName={itemName} />
  const { streak } = recordOf(getSave(), match.state.game, match.format)
  return (
    <div className="reward">
      <span className="reward-line">
        <Coins amount={earned.coins} plus /><span className="xp-gain">{t('reward.xp', { xp: number(earned.roundXp + earned.matchXp) })}</span>
        {streak > 1 && <span className="streak">{t('reward.streak', { count: number(streak) })}</span>}
      </span>
      {!!match.missionCoins && <p className="mission-coins">{t('mission.reward', { coins: number(match.missionCoins) })}</p>}
      {earned.levels > 0 && <LevelUp level={earned.level} unlocked={earned.unlocked} />}
      <NextGoal save={getSave()} itemName={itemName} />
    </div>
  )
}

/** The results' one optional ad: the match Coins once more (A-66). What it shows comes from the save, so a reload shows the same. */
export function DoubleCoins({ paused }: { paused: boolean }) {
  const game = useContext(TableGame), match = useTableMatch()
  const busy = useAdActive()
  useStorageFailure()
  const [missed, setMissed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const asked = useRef(false)
  const coins = game ? doubleOffer(getSave(), game) : 0
  const open = !!game && coins > 0 && canDouble()
  useEffect(() => { if (open) offerShown(game) }, [open, game])
  // The ad took the focus from the button, which may be gone now.
  useEffect(() => {
    if (busy || paused || !asked.current) return
    asked.current = false;
    (box.current?.querySelector('button') ?? box.current?.closest('[role="dialog"]')?.querySelector<HTMLElement>('.modal-actions .primary'))?.focus()
  }, [busy, paused])
  if (!game || !match?.earned) return null
  const base = match.earned.coins
  const total = <span className="double-total">{t('double.total', { count: number(base * 2) })}</span>
  const watch = () => {
    const watching = watchToDouble(game)
    if (!watching) return
    asked.current = true
    setMissed(false)
    void watching.then(outcome => setMissed(outcome !== 'shown'))
  }
  const content = match.coinsDoubled ? <><b className="double-claimed"><Coin />{t('double.claimed', { count: number(base) })}</b>{total}</>
    : asked.current && busy ? <button type="button" className="double-button loading" disabled>{t('double.loading')}</button>
    : match.doubleUsed ? <span>{t('double.noBonus', { count: number(base) })}</span>
    : open && <>
      <button type="button" className="double-button" disabled={busy || paused} onClick={watch}><Icon name="play" />{t('double.watch', { count: number(coins) })}</button>
      {missed ? <span>{t('double.unavailable')}</span> : total}
    </>
  return <div className="double-coins" role="status" ref={box}>{content}</div>
}

export function Collection({ save, fresh, onBuy, onEquip, onClose }: {
  save: SaveData
  /** Level items that were new when the Collection was opened. */
  fresh: readonly ItemId[]
  onBuy: (id: ItemId) => void; onEquip: (id: ItemId) => void; onClose: () => void
}) {
  const [tab, setTab] = useState<Slot>('cardBack')
  const { profile } = save
  const action = (id: ItemId) => {
    if (!isAvailable(id)) return <button type="button" disabled>{t('collection.soon')}</button>
    const name = itemName(id), source = sourceOf(id), used = isEquipped(profile, id)
    // "In use" is not `disabled`: buying turns the pressed button into this one, and it keeps the focus.
    if (owns(profile, id)) {
      return (
        <button type="button" className={used ? 'in-use' : ''} aria-disabled={used} aria-label={`${name}: ${t(used ? 'collection.inUse' : 'collection.use')}`}
          onClick={() => { if (!used) onEquip(id) }}>{t(used ? 'collection.inUse' : 'collection.use')}</button>
      )
    }
    if (source.type === 'level') return <button type="button" disabled>{t('profile.level', { level: number(source.level) })}</button>
    return source.type === 'coins' && (
      <button type="button" className="primary" disabled={profile.coins < source.price} onClick={() => onBuy(id)}
        aria-label={`${name}: ${t('collection.buy', { price: number(source.price) })}`}><Coin />{number(source.price)}</button>
    )
  }
  return (
    <Modal title={t('collection.title')} onClose={onClose} className="collection">
      <div className="collection-bar">
        <div className="segmented" role="radiogroup" aria-label={t('collection.title')}>
          {(Object.keys(ITEMS) as Slot[]).map(id => (
            <button key={id} type="button" role="radio" aria-checked={tab === id} className={tab === id ? 'selected' : ''} onClick={() => setTab(id)}>{t(TAB_NAME[id])}</button>
          ))}
        </div>
        <Coins amount={profile.coins} />
      </div>
      <ul className="items" data-tab={tab}>
        {ITEMS[tab].map((id: ItemId) => {
          const used = isEquipped(profile, id)
          return (
            <li key={id} data-item={id} data-pending={ART_PENDING.has(id) || undefined} className={used ? 'used' : !owns(profile, id) && sourceOf(id).type === 'level' ? 'locked' : ''}>
              {isPlaceId(id) ? <img className="place-thumb" src={placeThumb(id)} alt="" draggable={false} />
                : isCardBackId(id) ? <div className="card back" style={{ '--card-back': `url("${cardBack(id)}")` } as CSSProperties} aria-hidden="true" />
                : isTableId(id) ? <img className="table-thumb" src={tableArt(id, 'thumb')} alt="" draggable={false} />
                : <Avatar id={toPortrait(id)} mood={used ? 'happy' : 'normal'} />}
              <span className="item-name">{itemName(id)}</span>
              {action(id)}
              {ART_PENDING.has(id) && isAvailable(id) && <span className="stand-in">{t('collection.standIn')}</span>}
              {fresh.includes(id) && <span className="new-tag">{t('collection.new')}</span>}
            </li>
          )
        })}
      </ul>
      <p className="note">{t(TAB_NOTE[tab])}</p>
    </Modal>
  )
}

const Stat = ({ id, children }: { id: MessageId; children: string }) => <div><dt>{t(id)}</dt><dd>{children}</dd></div>

const percent = (part: number, whole: number) => whole ? t('records.percent', { value: number(Math.round(part / whole * 100)) }) : '–'

/** The lifetime totals and the games stay in view; only the chosen game's formats scroll. */
export function Records({ save, order, onClose }: { save: SaveData; order: readonly GameId[]; onClose: () => void }) {
  const total = overall(save)
  const { xp, recent = [] } = save.profile
  const recordsOf = (game: GameId) => GAME_FORMATS[game].map(format => ({ format, record: recordOf(save, game, format) }))
  const [game, setGame] = useState<GameId>(() => recent.find(id => recordsOf(id).some(({ record }) => playedIn(record) > 0)) ?? order[0]!)
  return (
    <Modal title={t('records.title')} onClose={onClose} className="records tabbed">
      <dl className="stats overall">
        <Stat id="records.level">{number(levelOf(xp))}</Stat><Stat id="records.xp">{number(xp)}</Stat>
        <Stat id="records.played">{number(total.played)}</Stat><Stat id="records.wins">{number(total.wins)}</Stat>
        <Stat id="records.winRate">{percent(total.wins, total.played)}</Stat><Stat id="records.abandoned">{number(total.abandoned)}</Stat>
      </dl>
      <div className="game-tabs" role="radiogroup" aria-label={t('records.title')}>
        {order.map(id => (
          <button key={id} type="button" role="radio" aria-checked={game === id} aria-label={t(GAME_NAME[id])} className={game === id ? 'selected' : ''} data-game={id} onClick={() => setGame(id)}>
            <img src={gameIcon(id)} alt="" draggable={false} /><span>{t(GAME_NAME[id])}</span>
          </button>
        ))}
      </div>
      <section key={game} className="modal-body record-game" data-game={game} tabIndex={0} aria-label={t(GAME_NAME[game])}>
        <h3>{t(GAME_NAME[game])}</h3>
        <div className="record-formats">
          {recordsOf(game).map(({ format, record }) => {
            const played = playedIn(record), average = averagePlace(record), wins = record.places[0]!
            return (
              <div key={format} className="record-format" data-format={format}>
                <h4>{t(`format.${format}`)}</h4>
                {played + record.abandoned === 0 ? <p className="note">{t('records.empty')}</p> : <>
                  <dl className="stats main-stats">
                    <Stat id="records.played">{number(played)}</Stat>
                    <Stat id="records.wins">{number(wins)}</Stat>
                    <Stat id="records.winRate">{percent(wins, played)}</Stat>
                    <Stat id="records.streak">{number(record.streak)}</Stat>
                    <Stat id="records.bestStreak">{number(record.bestStreak)}</Stat>
                  </dl>
                  <dl className="more-stats">
                    <Stat id="records.averagePlace">{average === null ? '–' : number(Math.round(average * 10) / 10)}</Stat>
                    {BEST_SCORE[game] && <Stat id="records.best">{record.best === null ? '–' : game === 'hearts-deluxe' ? signed(record.best) : number(record.best)}</Stat>}
                    <Stat id="records.abandoned">{number(record.abandoned)}</Stat>
                  </dl>
                </>}
              </div>
            )
          })}
        </div>
      </section>
    </Modal>
  )
}
