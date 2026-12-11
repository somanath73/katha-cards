import { useI18n } from '../i18n'

// Image-attribution modal. Lists the source/author/license for cards that use
// real freely-licensed photographs (e.g. Wikimedia Commons), satisfying the
// attribution terms of CC / GODL licenses. Illustrated cards need no credit.
// An entry with "adapted": true is a card whose picture was made FROM that photograph
// or drawing (retouched with an image model: people and clutter removed; light, framing or
// surroundings changed; a drawing given the look of a photograph).
// The licenses ask that such changes are stated and, for share-alike ones, that the adapted
// picture keeps the same license, so the modal says both.
// `titles` (card id → the card's title in the chosen language) names each entry;
// without it the name is made from the card id. Authors and license names are
// proper names and stay as they are.
export default function Credits({ credits, titles, onClose }) {
  const { t } = useI18n()
  const adapted = credits.some((c) => c.adapted)
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box credits-box" style={{ '--accent': '#6fd6ff', '--glow': 'rgba(111,214,255,0.3)' }}>
        <button className="modal-x" onClick={onClose} aria-label={t('quiz.close')}>
          ✕
        </button>
        <h3 className="credits-title">{t('credits.title')}</h3>
        <p className="credits-intro">{t('credits.intro')}</p>
        {adapted && <p className="credits-intro">{t('credits.adaptedNote')}</p>}
        <ul className="credits-list">
          {credits.map((c) => (
            <li key={c.id}>
              <a href={c.source} target="_blank" rel="noopener noreferrer">
                {titles?.[c.id] || c.id.replace(/-/g, ' ')}
              </a>
              <span className="credits-meta">
                {c.artist && c.artist !== 'Unknown' ? `${c.artist} · ` : ''}
                {c.licenseUrl ? (
                  <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">
                    {c.license}
                  </a>
                ) : (
                  c.license
                )}
                {c.adapted ? ` · ${t('credits.adapted')}` : ''}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
