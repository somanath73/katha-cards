import { LANGS, useI18n } from '../i18n'
import { sfx } from '../lib/sound'

// The language choice: English · తెలుగు · हिन्दी. Each name is written in its own
// language, so it can be found by someone who does not read the current one.
// Shown on the first screen and in the profile menu; the choice is kept on the device.
export default function LangPicker({ className = '' }) {
  const { lang, setLang } = useI18n()
  return (
    <div className={`langpick ${className}`} role="group" aria-label="Language · భాష · भाषा">
      <span className="langpick-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      </span>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          className={lang === l.code ? 'on' : ''}
          aria-pressed={lang === l.code}
          onClick={() => {
            if (l.code === lang) return
            sfx('tap')
            setLang(l.code)
          }}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}
