import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import Emblem from './Emblem'
import { CardBack } from './TarotCard'
import { paletteFor } from '../data/palettes'
import { drawQuestions, toRoman, withExtraQuestions } from '../lib/random'
import { withV } from '../lib/imgver'
import { sfx } from '../lib/sound'
import { FREE_DAILY_DRAWS, freeDrawsLeft, noteFreeDraw } from '../lib/premium'
import { fetchPremiumQuestions } from '../lib/account'
import { BACKEND } from '../lib/supabase'
import { useI18n } from '../i18n'
import { fetchBankText, localizeQuestion } from '../i18n/data'

const DIFF_TABS = ['all', 'easy', 'medium', 'hard']

// `card` arrives with its title, sub-title and blurb already in the player's
// language (the deck screen and the Daily Challenge see to that). The questions
// are drawn from the English bank, which holds the answer key, and each one is
// then shown in the player's language where a translation of it exists.
export default function QuizModal({ card, categoryId, progress, premium, onUpgrade, onClose, daily = false, deckName }) {
  const { t, rich, lang } = useI18n()
  const pal = paletteFor(card.palette)
  const imgSrc = card.image ? withV(`${import.meta.env.BASE_URL}data/${categoryId}/${card.image}`) : null
  const [bank, setBank] = useState(null)
  // This card's questions in the chosen language: undefined while being fetched,
  // null when there are none (English, or a card not translated yet).
  const [bankText, setBankText] = useState(lang === 'en' ? null : undefined)
  const [missing, setMissing] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [stage, setStage] = useState('reveal') // reveal | quiz | result
  const [qs, setQs] = useState([])
  const [qi, setQi] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  const [difficulty, setDifficulty] = useState(daily ? 'hard' : premium ? 'all' : 'easy')
  const [premiumQs, setPremiumQs] = useState(null) // medium/hard from the server (accounts mode)
  const [loadingPremium, setLoadingPremium] = useState(false)
  const retryRef = useRef(null)

  useEffect(() => {
    let dead = false
    const load = () =>
      fetch(`${import.meta.env.BASE_URL}data/${categoryId}/questions/${card.id}.json`)
        .then((r) => {
          if (!r.ok) throw new Error('not ready')
          return r.json()
        })
        .then((d) => {
          if (dead) return
          setBank(d.questions)
          setMissing(false)
        })
        .catch(() => {
          if (dead) return
          setMissing(true)
          retryRef.current = setTimeout(load, 4000)
        })
    load()
    const flipTimer = setTimeout(() => {
      setFlipped(true)
      sfx('flip')
    }, 350)
    return () => {
      dead = true
      clearTimeout(retryRef.current)
      clearTimeout(flipTimer)
    }
  }, [card.id, categoryId])

  useEffect(() => {
    let dead = false
    setBankText(lang === 'en' ? null : undefined)
    if (lang !== 'en') {
      fetchBankText(categoryId, card.id, lang).then((m) => {
        if (!dead) setBankText(m)
      })
    }
    return () => {
      dead = true
    }
  }, [card.id, categoryId, lang])

  // The draw button waits for both, so a round is never half in each language
  // only because the translation arrived a moment late.
  const ready = Boolean(bank) && bankText !== undefined

  const begin = async () => {
    const diff = daily ? 'hard' : premium ? difficulty : 'easy'
    // The daily challenge is its own free round — it doesn't count against the
    // free-play limit.
    const limited = !daily && !premium && BACKEND && FREE_DAILY_DRAWS > 0
    if (limited && freeDrawsLeft() <= 0) {
      sfx('locked')
      setStage('limit')
      return
    }
    let pool = bank
    // Content protection: in accounts mode the static bank may hold only the easy
    // questions — fetch the protected medium/hard set from the server.
    if (BACKEND && diff !== 'easy' && (premium || daily)) {
      let pq = premiumQs
      if (pq === null) {
        setLoadingPremium(true)
        pq = await fetchPremiumQuestions(categoryId, card.id)
        setPremiumQs(pq)
        setLoadingPremium(false)
      }
      pool = withExtraQuestions(bank, pq)
    }
    // premium:true forces a real difficulty-filtered draw — the daily challenge
    // serves Hard to everyone, regardless of the player's plan.
    const drawn = drawQuestions(pool, 3, progress.seenFor(card.id), { difficulty: diff, premium: premium || daily })
    // Wording only: the answer index and the difficulty stay the English question's.
    setQs(drawn.map((q) => localizeQuestion(q, bankText)))
    if (limited) noteFreeDraw()
    sfx('flip')
    setStage('quiz')
    setQi(0)
    setScore(0)
    setPicked(null)
  }

  const close = () => {
    sfx('close')
    onClose()
  }

  const pickDifficulty = (d) => {
    if (!premium && d !== 'easy') {
      sfx('locked')
      onUpgrade(t('quiz.premiumFeature', { d: t(`diff.${d}`) }))
      return
    }
    sfx('tap')
    setDifficulty(d)
  }

  const choose = (i) => {
    if (picked !== null) return
    setPicked(i)
    const right = i === qs[qi].answer
    if (right) setScore((s) => s + 1)
    sfx(right ? 'correct' : 'wrong')
  }

  const next = () => {
    if (qi < qs.length - 1) {
      setQi(qi + 1)
      setPicked(null)
      sfx('tap')
    } else {
      progress.record(categoryId, card.id, score, qs.map((q) => q.id))
      setStage('result')
      if (score === 3) {
        sfx('win')
        confetti({
          particleCount: 170,
          spread: 80,
          origin: { y: 0.6 },
          colors: [pal.accent, '#ffffff', '#e9c46a'],
        })
      } else {
        sfx('result')
      }
    }
  }

  const q = qs[qi]
  const bold = { b: (s) => <b>{s}</b> }

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div
        className="modal-box"
        style={{ '--c1': pal.c1, '--c2': pal.c2, '--accent': pal.accent, '--glow': pal.glow }}
      >
        <button className="modal-x" onClick={close} aria-label={t('quiz.close')}>
          ✕
        </button>

        {stage === 'reveal' && (
          <div className="reveal">
            <div className={`flip ${flipped ? 'flipped' : ''}`}>
              <div className="flip-inner">
                <div className="flip-back">
                  <CardBack />
                </div>
                <div className="flip-front">
                  <div className={`reveal-card ${imgSrc ? 'has-art' : ''}`}>
                    {imgSrc && <img className="reveal-art" src={imgSrc} alt={card.title} />}
                    {imgSrc && <div className="reveal-shade" />}
                    <span className="tcard-numeral">{toRoman(card.order)}</span>
                    {!imgSrc && (
                      <div className="reveal-emblem">
                        <Emblem name={card.emblem} />
                      </div>
                    )}
                    <div className="reveal-card-foot">
                      <h3>{card.title}</h3>
                      <p className="reveal-sub">{card.subtitle}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="reveal-desc">{card.description}</p>
            {ready ? (
              <>
                {daily && (
                  <div className="daily-banner">
                    🗓️ {t('quiz.daily')}{deckName ? ` · ${deckName}` : ''} · <b>{t('diff.hard')}</b>
                  </div>
                )}
                <div className="diff-pick" role="group" aria-label={t('quiz.diffGroup')} hidden={daily}>
                  {DIFF_TABS.map((d) => {
                    const locked = !premium && d !== 'easy'
                    const on = (premium ? difficulty : 'easy') === d
                    return (
                      <button
                        key={d}
                        className={`diff-tab ${d !== 'all' ? `diff-${d}` : ''} ${on ? 'on' : ''} ${
                          locked ? 'locked' : ''
                        }`}
                        onClick={() => pickDifficulty(d)}
                        aria-pressed={on}
                      >
                        {locked && <span className="diff-lock">🔒</span>}
                        {t(`diff.${d}`)}
                      </button>
                    )
                  })}
                </div>
                <button className="btn-gold pulse" onClick={begin} disabled={loadingPremium}>
                  {loadingPremium
                    ? t('quiz.summoning')
                    : daily
                      ? t('quiz.beginDaily')
                      : t(`quiz.draw.${premium ? difficulty : 'easy'}`)}
                </button>
                {!premium && !daily && (
                  <button className="reveal-upsell linklike" onClick={() => onUpgrade()}>
                    {rich('quiz.upsell', bold)}
                  </button>
                )}
              </>
            ) : (
              <p className="inscribe">{t(missing ? 'quiz.inscribing' : 'quiz.opening')}</p>
            )}
          </div>
        )}

        {stage === 'quiz' && q && (
          <div className="quiz" key={q.id}>
            <div className="quiz-top">
              <span className="quiz-card-name">{card.title}</span>
              <div className="quiz-dots">
                {qs.map((_, i) => (
                  <span key={i} className={`qdot ${i < qi ? 'done' : i === qi ? 'now' : ''}`} />
                ))}
              </div>
              <span className={`diff diff-${q.difficulty}`}>{t(`diff.${q.difficulty}`)}</span>
            </div>
            <h3 className="quiz-q">{q.q}</h3>
            <div className="opts">
              {q.options.map((opt, i) => {
                let cls = 'opt'
                if (picked !== null) {
                  if (i === q.answer) cls += ' correct'
                  else if (i === picked) cls += ' wrong'
                  else cls += ' faded'
                }
                return (
                  <button key={i} className={cls} onClick={() => choose(i)}>
                    <span className="opt-key">{String.fromCharCode(65 + i)}</span>
                    {opt}
                  </button>
                )
              })}
            </div>
            {picked !== null && (
              <div className="after">
                <p className="explain">
                  <b>✦ {t(picked === q.answer ? 'quiz.right' : 'quiz.wrong')}</b> {q.explanation}
                </p>
                <button className="btn-gold" onClick={next}>
                  {t(qi < qs.length - 1 ? 'quiz.next' : 'quiz.seeResult')}
                </button>
              </div>
            )}
          </div>
        )}

        {stage === 'result' && (
          <div className="result">
            <div className="result-stars">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`rstar ${i < score ? 'lit' : ''}`}
                  style={{ animationDelay: `${i * 0.18}s` }}
                >
                  ★
                </span>
              ))}
            </div>
            <h3>{t(`result.${Math.max(0, Math.min(3, score))}`)}</h3>
            <p>{rich('result.line', bold, { score, title: card.title })}</p>
            <div className="result-actions">
              <button className="btn-gold" onClick={begin}>
                {t(premium ? 'result.drawNew' : 'result.replay')}
              </button>
              <button className="btn-ghost" onClick={close}>
                {t('result.back')}
              </button>
            </div>
            {!premium && (
              <button className="reveal-upsell linklike" onClick={() => onUpgrade()}>
                {rich('result.upsell', bold)}
              </button>
            )}
          </div>
        )}

        {stage === 'limit' && (
          <div className="result">
            <div className="result-stars">
              <span className="rstar lit">🌙</span>
            </div>
            <h3>{t('limit.title')}</h3>
            <p>{t('limit.body', { n: FREE_DAILY_DRAWS })}</p>
            <div className="result-actions">
              <button className="btn-gold" onClick={() => onUpgrade(t('limit.reason'))}>
                {t('premium.go')}
              </button>
              <button className="btn-ghost" onClick={close}>
                {t('result.back')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
