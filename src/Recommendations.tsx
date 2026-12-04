import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Laptop, MapPin, UsersRound } from 'lucide-react'
import { api } from './api'
import type { StudyGoal, StudyRanking } from './api'
import { Field, FormError } from './forms'
import { PlaceCategory } from './PlaceCard'
import { accessTypes, amenities } from './places'
import type { Amenity, Place } from './places'

const goals = [
  { value: 'EXAM', label: 'Przygotowanie do egzaminu', Icon: BookOpen },
  { value: 'LAPTOP', label: 'Praca z laptopem', Icon: Laptop },
  { value: 'GROUP', label: 'Spotkanie grupowe', Icon: UsersRound },
] as const

type Results =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; ranking: StudyRanking }
  | { state: 'error'; error: unknown }

export default function Recommendations({ districts, onOpen }: {
  districts: string[]
  onOpen: (place: Place, button: HTMLButtonElement) => void
}) {
  const [results, setResults] = useState<Results>({ state: 'idle' })
  const request = useRef<AbortController | null>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const loading = results.state === 'loading'

  useEffect(() => () => request.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

    const form = new FormData(event.currentTarget)
    const controller = new AbortController()
    request.current = controller
    setResults({ state: 'loading' })

    try {
      const ranking = await api.recommendations({
        goal: form.get('goal') as StudyGoal,
        freeOnly: form.has('freeOnly'),
        district: String(form.get('district') ?? ''),
        requiredAmenity: form.get('requiredAmenity') as Amenity | '',
      }, controller.signal)
      if (!controller.signal.aborted) {
        setResults({ state: 'ready', ranking })
        resultsHeading.current?.focus()
      }
    } catch (error) {
      if (!controller.signal.aborted) setResults({ state: 'error', error })
    } finally {
      request.current = null
    }
  }

  return (
    <div className="study-layout">
      <form className="form-panel form-stack study-form" onSubmit={submit}
        onChange={() => { if (results.state === 'ready' || results.state === 'error') setResults({ state: 'idle' }) }}>
        <fieldset disabled={loading}>
          <fieldset className="study-options">
            <legend>Cel nauki</legend>
            {goals.map(({ value, label, Icon }) => (
              <label key={value} className="study-option">
                <input type="radio" name="goal" value={value} defaultChecked={value === 'EXAM'} />
                <Icon size={18} aria-hidden="true" />
                {label}
              </label>
            ))}
          </fieldset>
          <Field label="Dzielnica">
            {(props) => <select {...props} name="district" defaultValue="">
              <option value="">Dowolna dzielnica</option>
              {districts.map((district) => <option key={district}>{district}</option>)}
            </select>}
          </Field>
          <Field label="Wymagane udogodnienie">
            {(props) => <select {...props} name="requiredAmenity" defaultValue="">
              <option value="">Brak wymagań</option>
              {Object.entries(amenities).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>}
          </Field>
          <label className="study-check"><input name="freeOnly" type="checkbox" /> Tylko bezpłatny wstęp</label>
          <button type="submit" className="primary-button">{loading ? 'Dobieranie miejsc…' : 'Pokaż dopasowania'}</button>
        </fieldset>
      </form>

      <section className="study-results" aria-labelledby="study-results-title">
        <h2 id="study-results-title" tabIndex={-1} ref={resultsHeading}>Dopasowane miejsca</h2>
        {results.state === 'idle' && <p className="muted">Wybierz cel i ustaw warunki, które są dla Ciebie ważne.</p>}
        {results.state === 'loading' && <p className="muted" role="status">Sprawdzanie katalogu…</p>}
        {results.state === 'error' && <FormError error={results.error} />}
        {results.state === 'ready' && (
          results.ranking.matches.length === 0
            ? <div className="empty-state" role="status">
              <p>Brak dopasowań. Zmień dzielnicę, cel lub jeden z wymaganych warunków.</p>
            </div>
            : <ol className="study-matches" aria-label="Miejsca według punktacji">
              {results.ranking.matches.map(({ place, points, reasons }) => (
                <li key={place.id} className="form-panel study-match">
                  <div className="study-match-top">
                    <PlaceCategory category={place.category} />
                    <strong className="study-score">
                      <span aria-hidden="true">{points} / {results.ranking.maxPoints} pkt</span>
                      <span className="sr-only">{points} na {results.ranking.maxPoints} punktów</span>
                    </strong>
                  </div>
                  <h3>{place.name}</h3>
                  <p className="district"><MapPin size={15} aria-hidden="true" /> {place.address} · {place.district}</p>
                  <p>{accessTypes[place.accessType]} <span className="muted">· {place.accessNote}</span></p>
                  <ul className="study-reasons" aria-label="Udogodnienia uwzględnione w punktacji">
                    {reasons.map(({ amenity, points: weight }) => (
                      <li key={amenity}><strong>+{weight}</strong> {amenities[amenity]}</li>
                    ))}
                  </ul>
                  {!reasons.some(({ amenity }) => amenity === results.ranking.primaryAmenity) && (
                    <p className="muted">Brak potwierdzenia udogodnienia „{amenities[results.ranking.primaryAmenity]}”.</p>
                  )}
                  <button type="button" className="text-button" aria-label={`Zobacz szczegóły: ${place.name}`}
                    onClick={(event) => onOpen(place, event.currentTarget)}>Zobacz szczegóły</button>
                </li>
              ))}
            </ol>
        )}
      </section>
    </div>
  )
}
