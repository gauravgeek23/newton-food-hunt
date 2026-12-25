import { ArrowLeft, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { distanceText, openState, perHead, rupees, type Place } from './lib'
import { CHEAP_HEAD, EASED, suggest, type Answers, type Must } from './pick'
import { phone, useDismiss } from './sheet'
import { Chip, DietMark, Photo } from './ui'

type Step = { key: 'want' | 'who' | 'where'; ask: string; options: { id: string; label: string; hint: string }[] }
const STEPS: Step[] = [
  { key: 'want', ask: 'What are you in the mood for?', options: [
    { id: 'meal', label: 'A proper meal', hint: 'Sit down for lunch or dinner' },
    { id: 'light', label: 'Something light', hint: 'Tiffin, snacks or a café bite' },
    { id: 'coffee', label: 'Coffee', hint: 'A café to sit in or work from' },
    { id: 'dessert', label: 'Dessert', hint: 'Ice cream, cakes and bakes' },
    { id: 'drinks', label: 'Drinks', hint: 'Breweries, pubs and bars' },
  ] },
  { key: 'who', ask: 'Who is coming?', options: [
    { id: 'solo', label: 'Just me', hint: 'Easy to walk into alone' },
    { id: 'two', label: 'Two of us', hint: 'Somewhere you can talk' },
    { id: 'small', label: 'A small team', hint: '3 to 7 people' },
    { id: 'big', label: 'A big team', hint: '8 or more, with room for you' },
  ] },
  { key: 'where', ask: 'How far will you go?', options: [
    { id: 'walk', label: 'Walking distance', hint: 'Up to 1.2 km from the office' },
    { id: 'near', label: 'A short ride', hint: 'Up to 2.5 km' },
    { id: 'any', label: 'Anywhere', hint: 'All of Jayanagar and JP Nagar' },
  ] },
]
const MUSTS: { id: Must; label: string }[] = [
  { id: 'veg', label: 'Pure veg' }, { id: 'cheap', label: `Under ${rupees(CHEAP_HEAD)} a head` }, { id: 'open', label: 'Open now' },
]
const LAST = STEPS.length
const EMPTY: Partial<Answers> = { must: [] }

/** A few questions, then two places to go. Grows out of its button on desktop, and is a bottom sheet on a phone. */
export function Finder({ open, all, onClose, onPick }: { open: boolean; all: Place[]; onClose: () => void; onPick: (id: string) => void }) {
  const box = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const swipe = useDismiss(box, onClose)
  const [step, setStep] = useState(0)
  const [a, setA] = useState<Partial<Answers>>(EMPTY)
  const [page, setPage] = useState(0)
  const must = a.must ?? []
  const done = step > LAST

  useEffect(() => {
    const d = box.current!
    d.style.transform = ''
    d.style.transition = ''
    if (!open) { if (d.open) d.close(); return }
    if (!d.open) { if (phone()) d.showModal(); else d.show() }
  }, [open])
  // Each question is a new screen, so screen readers and the keyboard start from its heading.
  useEffect(() => { if (open) title.current?.focus({ preventScroll: true }) }, [open, step])

  const result = useMemo(() => (done ? suggest(all, a as Answers) : undefined), [done, all, a])
  const pages = Math.max(1, Math.ceil((result?.places.length ?? 0) / 2))
  const shown = result?.places.slice((page % pages) * 2, (page % pages) * 2 + 2) ?? []
  const restart = () => { setA(EMPTY); setPage(0); setStep(0) }
  const now = STEPS[step]

  return (
    <dialog ref={box} className="finder" aria-labelledby="finder-title" onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === box.current) onClose() }}>
      <header {...swipe}>
        <span className="grab" aria-hidden />
        {step > 0 ? <button type="button" className="round" aria-label="Back" onClick={() => { setPage(0); setStep(step - 1) }}><ArrowLeft size={19} aria-hidden /></button> : <span className="round" aria-hidden />}
        <span className="finder-steps" role="img" aria-label={done ? 'Your picks' : `Question ${step + 1} of ${LAST + 1}`}>{Array.from({ length: LAST + 1 }, (_, i) => <i key={i} data-on={i <= step} />)}</span>
        <button type="button" className="round" aria-label="Close" onClick={onClose}><X size={19} aria-hidden /></button>
      </header>
      <div className="finder-body" key={step}>
        <h2 id="finder-title" ref={title} tabIndex={-1}>{done ? (shown.length ? (shown.length > 1 ? 'Go to one of these' : 'Go here') : 'Nothing fits that') : now?.ask ?? 'Any must-haves?'}</h2>
        {now && <ul className="answers">{now.options.map(({ id, label, hint }) => (
          <li key={id}><button type="button" className="answer" aria-pressed={a[now.key] === id} onClick={() => { setA({ ...a, [now.key]: id }); setStep(step + 1) }}>
            <b>{label}</b><small>{hint}</small>
          </button></li>
        ))}</ul>}
        {step === LAST && <>
          <p className="finder-note">Pick any that matter, or skip straight to your picks.</p>
          <div className="chips">{MUSTS.map(({ id, label }) => <Chip key={id} on={must.includes(id)} onClick={() => setA({ ...a, must: must.includes(id) ? must.filter((x) => x !== id) : [...must, id] })}>{label}</Chip>)}</div>
          <button type="button" className="btn solid finder-go" onClick={() => { setPage(0); setStep(LAST + 1) }}>Show my picks</button>
        </>}
        {done && <>
          {result!.eased.length > 0 && <p className="finder-note">Nothing matched every answer. These come closest, but {result!.eased.map((k) => EASED[k]).join(', and ')}.</p>}
          {!shown.length && <p className="finder-note">We do not have a {must.includes('veg') ? 'confirmed pure veg ' : ''}place like that yet. Go back and change an answer.</p>}
          <ul className="picks">{shown.map((p) => <Pick key={p.id} place={p} big={a.who === 'big'} onPick={onPick} />)}</ul>
          <div className="finder-foot">
            <button type="button" className="btn" onClick={restart}>Start again</button>
            {pages > 1 && <button type="button" className="btn" onClick={() => setPage(page + 1)}>{(page + 1) % pages ? 'Show two more' : 'Back to the first two'}</button>}
          </div>
        </>}
      </div>
    </dialog>
  )
}

function Pick({ place: p, big, onPick }: { place: Place; big: boolean; onPick: (id: string) => void }) {
  const pp = perHead(p)
  const hours = openState(p)
  return (
    <li><button type="button" className="pick" onClick={() => onPick(p.id)}>
      <Photo place={p} tag />
      <span>
        <b className="pick-name">{p.name}{p.diet && <DietMark diet={p.diet} />}</b>
        <span className="pick-why">{big && p.team ? p.team.note : p.why}</span>
        <small>{[p.rating && `Rated ${p.rating.toFixed(1)}`, pp && `${rupees(pp)} a head`, `${distanceText(p.km)} away`, hours?.text.toLowerCase()].filter(Boolean).join(', ')}</small>
      </span>
    </button></li>
  )
}
