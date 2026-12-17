import { LANGUAGES, LOCALES, interfaceDirection, type LocaleLanguage } from '../i18n/languages'
import { Modal } from './Overlays'
import './language-dialog.css'

export function LanguageGlobe() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </svg>
  )
}

export function LanguageDialog({ active, title, onChoose, onClose }: {
  active: LocaleLanguage
  title: string
  onChoose: (language: LocaleLanguage) => void
  onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose} className="language-dialog">
      <div className="language-options" dir={interfaceDirection(active)}>
        {LANGUAGES.map(language => (
          <button type="button" key={language} aria-pressed={language === active}
            lang={LOCALES[language].tag} dir={interfaceDirection(language)} onClick={() => onChoose(language)}>
            {LOCALES[language].name}
            {language === active && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </Modal>
  )
}
