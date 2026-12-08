import { useEffect, useReducer, useState } from 'react'
import { randomSeed } from '../core/rng'
import { FORMATS, ROUNDS, type Format } from '../games/crazy-eights/types'
import { LanguageContext, setLanguage, t, type Language } from '../i18n/i18n'
import { newSavedMatch } from '../match/session'
import { reportGameReady, usePageHidden, usePlatformState } from '../platform/bridge'
import { useStorageFailure } from '../platform/storage'
import { flushSave, getSave, updateSave, type LoadNotice, type SavedMatch, type SaveData, type Speed } from '../profile/save'
import { Confirm, HowToPlay, Modal, Segmented } from './Overlays'
import { CardFace } from './CardView'
import { Table } from './Table'

type Screen = 'title' | 'format' | 'table'
declare const __APP_VERSION__: string

const withMatch = (save: SaveData, match: SavedMatch | undefined): SaveData => {
  const matches = { ...save.matches }
  if (match) matches['crazy-eights'] = match
  else delete matches['crazy-eights']
  return { ...save, matches }
}

export function App({ initialLanguage, notice: initialNotice }: { initialLanguage: Language; notice: LoadNotice }) {
  const [language, setLanguageState] = useState(initialLanguage)
  setLanguage(language)
  const [screen, setScreen] = useState<Screen>('title')
  const [tableMatch, setTableMatch] = useState<SavedMatch | null>(null)
  const [tableKey, setTableKey] = useState(0)
  const [notice, setNotice] = useState<LoadNotice>(initialNotice)
  const [howTo, setHowTo] = useState(false)
  const [confirmFormat, setConfirmFormat] = useState<Format | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const platform = usePlatformState()
  const hidden = usePageHidden()
  const storageFailed = useStorageFailure()
  const save = getSave()
  const settings = save.profile.settings
  const saved = save.matches['crazy-eights']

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

  const startMatch = (format: Format) => {
    const { match } = newSavedMatch(format, randomSeed())
    // Confirming a new match over one in progress abandons it (A-29); Records arrive on Day 8.
    updateSave(s => withMatch({ ...s, profile: { ...s.profile, lastFormat: { ...s.profile.lastFormat, 'crazy-eights': format } } }, match), true)
    setConfirmFormat(null)
    setTableMatch(match)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const requestStart = (format: Format) => {
    const current = getSave().matches['crazy-eights']
    if (current && current.state.phase !== 'matchOver') setConfirmFormat(format)
    else startMatch(format)
  }

  const resume = () => {
    if (!saved) return
    setTableMatch(saved)
    setTableKey(key => key + 1)
    setScreen('table')
  }

  const leaveTable = () => { flushSave(); setScreen('title') }
  const finishMatch = () => { updateSave(s => withMatch(s, undefined), true); setScreen('title') }

  let content
  if (screen === 'table' && tableMatch) {
    content = (
      <Table key={tableKey} initial={tableMatch} speed={settings.speed} language={language}
        externalPause={platform.paused || hidden}
        onSpeed={changeSpeed} onLanguage={changeLanguage}
        onChange={(match, meaningful) => updateSave(s => withMatch(s, match), meaningful)}
        onLeave={leaveTable} onPlayAgain={startMatch} onFinish={finishMatch} />
    )
  } else if (screen === 'format') {
    content = <FormatSelect initial={save.profile.lastFormat['crazy-eights'] ?? 'quick'} onStart={requestStart}
      onBack={() => setScreen('title')} onHowTo={() => setHowTo(true)} />
  } else {
    content = (
      <div className="screen title-screen">
        <div className="title-cards" aria-hidden="true">
          <CardFace card="8S" /><CardFace card="AH" /><CardFace card="KC" /><CardFace card="QD" />
        </div>
        <h1>{t('app.title')}</h1>
        <p className="subtitle">{t('app.subtitle')}</p>
        <section className="game-tile">
          <h2>{t('game.crazyEights')}</h2>
          <p>{t('game.crazyEights.tagline')}</p>
          <div className="tile-actions">
            {saved && (
              <button type="button" className="primary" onClick={resume}>
                {t('title.resume')}
                <small>{t('title.resumeDetail', { format: t(`format.${saved.format}`), round: saved.state.round.number, total: ROUNDS[saved.format] })}</small>
              </button>
            )}
            <button type="button" className={saved ? '' : 'primary'} onClick={() => setScreen('format')}>{t('title.newMatch')}</button>
            <button type="button" className="link" onClick={() => setHowTo(true)}>{t('howto.title')}</button>
          </div>
        </section>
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
      <div className="app" data-screen={screen}>
        {content}
        {storageFailed && <div className="banner" role="status">{t('notice.storage')}</div>}
        {howTo && <HowToPlay onClose={() => setHowTo(false)} />}
        {confirmFormat && (
          <Confirm title={t('confirm.abandon.title')} body={t('confirm.abandon.body')} ok={t('confirm.abandon.ok')}
            onOk={() => startMatch(confirmFormat)} onCancel={() => setConfirmFormat(null)} />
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

function FormatSelect({ initial, onStart, onBack, onHowTo }: {
  initial: Format; onStart: (format: Format) => void; onBack: () => void; onHowTo: () => void
}) {
  const [format, setFormat] = useState<Format>(initial)
  return (
    <div className="screen format-screen">
      <h1>{t('game.crazyEights')}</h1>
      <h2>{t('format.title')}</h2>
      <div className="formats" role="radiogroup" aria-label={t('format.title')}>
        {FORMATS.map(option => (
          <button key={option} type="button" role="radio" aria-checked={option === format} data-format={option}
            className={`format ${option === format ? 'selected' : ''}`} onClick={() => setFormat(option)}>
            <span className="format-name">{t(`format.${option}`)}</span>
            <span className="format-rounds">{t('format.rounds', { count: ROUNDS[option] })}</span>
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
