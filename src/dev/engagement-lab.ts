// Development only. The sandbox uses a separate sessionStorage namespace per fixture.
import { applyAction } from '../games/crazy-eights/rules'
import { stepAI } from '../match/controller'
import { newSavedMatch } from '../match/session'
import { DAY_MS } from '../profile/engagement'
import { recordStep, startMatch } from '../profile/journey'
import { recordCompleted } from '../profile/records'
import { defaultSave } from '../profile/save'
import { labBridge } from './ad-lab'

function fixture(scenario: string) {
  let save = defaultSave()
  if (scenario === 'historical') {
    for (let i = 0; i < 12; i++) save = recordCompleted(save, 'hearts', 'quick', i === 0 ? 1 : 3, 20)
    return recordCompleted(save, 'old-maid', 'extended', 1, 0)
  }
  if (scenario !== 'final') return save
  for (let i = 0; i < 9; i++) save = recordCompleted(save, 'president', 'quick', 4, 0)
  let match = newSavedMatch('quick', 6).match
  save = startMatch(save, match, 'setup').save
  for (let step = 0; step < 82; step++) {
    const state = match.state.phase === 'roundOver'
      ? applyAction(match.state, { type: 'nextRound' }).state : stepAI(match.state).state
    match = { ...match, state }
    save = recordStep(save, 'crazy-eights', match, null).save
  }
  return save
}

export function engagementLab() {
  const scenario = new URLSearchParams(location.search).get('engagement')
  if (scenario !== 'clean' && scenario !== 'historical' && scenario !== 'final') return undefined
  const bridge = labBridge(true)!
  const prefix = `card-lounge-engagement/${scenario}/`
  const read = (key: string) => sessionStorage.getItem(prefix + key)
  const write = (key: string, value: string) => sessionStorage.setItem(prefix + key, value)
  const epoch = Number(read('clock') ?? Date.UTC(2026, 11, 17, 12))
  const started = performance.now()
  let offline = read('offline') === 'true'
  const panel = document.createElement('details')
  panel.style.cssText = 'position:fixed;bottom:4px;right:4px;z-index:990;background:#101820;color:white;padding:6px;font:13px sans-serif'
  panel.innerHTML = '<summary>Engagement playtest</summary><button type="button">Next UTC day and reload</button> <label><input type="checkbox"> Time unavailable</label>'
  const unavailable = panel.querySelector('input')!
  unavailable.checked = offline
  unavailable.onchange = () => {
    offline = unavailable.checked
    write('offline', String(offline))
    if (!offline) window.dispatchEvent(new Event('online'))
  }
  panel.querySelector('button')!.onclick = () => { write('clock', String(epoch + DAY_MS)); location.reload() }
  document.body.append(panel)
  return {
    ...bridge,
    platform: {
      ...bridge.platform,
      get isPaused() { return bridge.platform.isPaused },
      getServerTime: async () => {
        if (offline) throw Error('Fixture time unavailable')
        return Math.floor(epoch + performance.now() - started)
      },
    },
    storage: {
      get: async (keys: string[]) => keys.map(key => read(key) ?? JSON.stringify(fixture(scenario))),
      set: async (keys: string[], values: unknown[]) => { keys.forEach((key, index) => write(key, String(values[index]))) },
    },
  }
}
