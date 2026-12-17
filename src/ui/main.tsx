// Shared styles first, so that each game's own rules, imported with its table, come after them.
import './styles.css'
import './lobby.css'
import './lobby-motion.css'
import './table.css'
import './progress.css'
import './engagement.css'
import './languages.css'
import { createRoot } from 'react-dom/client'
import { loadCatalog } from '../i18n/catalogs'
import { automaticLanguage } from '../i18n/languages'
import { initBridge, platformLanguage, reportLoadingProgress, touchInput } from '../platform/bridge'
import { checkBrowserStorage, initStorage, storageFailed } from '../platform/storage'
import { settleOnLoad } from '../profile/journey'
import { getSave, loadSave, saveWritable } from '../profile/save'
import { commit } from './analytics'
import { App } from './App'
import { preloadLobby, preloadPortraits } from './art'
import { initSound } from './sound'

// Startup order (Playgama SDK required steps 2–4): the Bridge initialises first, the saved progress loads through it,
// and only then does the game render. Without the Bridge the game starts at once in standalone mode.
async function boot() {
  // Pretend ads for local tests (/?ads); the whole branch is absent from a build.
  const bridge = await initBridge(import.meta.env.DEV
    ? (await import('../dev/engagement-lab')).engagementLab() ?? (await import('../dev/ad-lab')).labBridge()
    : undefined)
  await initStorage(bridge)
  checkBrowserStorage()
  const notice = loadSave()
  const before = getSave()
  const settled = settleOnLoad(before, saveWritable() && !storageFailed())
  if (settled.save !== before) commit(() => settled, true)
  // Without its catalog the game starts in English and keeps the player's choice for the next launch.
  const wanted = getSave().profile.settings.language ?? automaticLanguage(platformLanguage())
  const [ready] = await Promise.all([loadCatalog(wanted), preloadLobby()])
  document.documentElement.dataset.input = touchInput() ? 'touch' : 'pointer'
  reportLoadingProgress(100)
  createRoot(document.getElementById('root')!).render(<App initialLanguage={ready ? wanted : 'en'} notice={notice} historicalCoins={settled.missionCoins} openingBalance={before.profile.coins} />)
  preloadPortraits()
  initSound()
}

void boot()
