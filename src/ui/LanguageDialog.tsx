import { t } from '../i18n/i18n'
import { automaticLanguage, interfaceDirection, LANGUAGES, LOCALES, type Language } from '../i18n/languages'
import { platformLanguage } from '../platform/bridge'
import { Modal } from './Overlays'

export const LanguageGlobe = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" />
  </svg>
)

/** Automatic and the twelve languages by their own names. A choice applies at once; the dialog stays, so it is easy to change back. */
export function LanguageDialog({ active, choice, onChoose, onClose }: {
  active: Language
  /** The player's own choice; null is Automatic. */
  choice: Language | null
  onChoose: (choice: Language | null) => void
  onClose: () => void
}) {
  const automatic = automaticLanguage(platformLanguage())
  return (
    <Modal title={t('settings.language')} onClose={onClose} className="language-dialog">
      <div className="language-options" data-active={active}>
        <button type="button" className="automatic" aria-pressed={choice === null} onClick={() => onChoose(null)}>
          <span>{t('language.auto')} <bdi lang={LOCALES[automatic].lang}>({LOCALES[automatic].name})</bdi></span>
          {choice === null && <span aria-hidden="true">✓</span>}
        </button>
        {LANGUAGES.map(language => (
          <button type="button" key={language} aria-pressed={language === choice} lang={LOCALES[language].lang} dir={interfaceDirection(language)} onClick={() => onChoose(language)}>
            {LOCALES[language].name}
            {language === choice && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </Modal>
  )
}
