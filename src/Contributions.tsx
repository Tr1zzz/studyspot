import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from './api'
import { Field, fieldError, FormError } from './forms'
import { accessTypes, amenities, categories, statuses } from './places'
import type { AccessType, Amenity, Category, Place, Submission } from './places'

export function Suggestions({ onFailure }: { onFailure: (failure: unknown) => void }) {
  const [entries, setEntries] = useState<Submission[] | null>(null)
  const [listError, setListError] = useState<unknown>(null)
  const [retry, setRetry] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api.suggestions(controller.signal).then(setEntries).catch((failure) => {
      if (controller.signal.aborted) return
      setListError(failure)
      onFailure(failure)
    })
    return () => controller.abort()
  }, [retry, onFailure])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '').trim()

    setFeedback('')
    setError(null)
    setBusy(true)
    try {
      const entry = await api.submit({
        name: value('name'),
        category: value('category') as Category,
        district: value('district'),
        address: value('address'),
        description: value('description'),
        accessType: value('accessType') as AccessType,
        accessNote: value('accessNote'),
        sourceUrl: value('sourceUrl'),
        amenities: data.getAll('amenities') as Amenity[],
      })
      if (entry) {
        setEntries((previous) => [entry, ...(previous?.filter(({ place }) => place.id !== entry.place.id) ?? [])])
      }
      setListError(null)
      setRetry((previous) => previous + 1)
      setFeedback('Zgłoszenie zostało zapisane. Pojawi się w katalogu po zatwierdzeniu przez moderatora.')
      form.reset()
    } catch (failure) {
      setError(failure)
      onFailure(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="contribution-layout">
      <form className="form-panel form-stack" onSubmit={submit}>
        <h2>Dane nowego miejsca</h2>
        <fieldset disabled={busy}>
          <div className="form-grid">
            <Field label="Nazwa" error={fieldError(error, 'name')}>
              {(props) => <input {...props} name="name" required maxLength={100} />}
            </Field>
            <Field label="Kategoria" error={fieldError(error, 'category')}>
              {(props) => <select {...props} name="category" required defaultValue="">
                <option value="" disabled>Wybierz kategorię</option>
                {Object.entries(categories).map(([key, category]) => <option key={key} value={key}>{category.singular}</option>)}
              </select>}
            </Field>
            <Field label="Dzielnica lub osiedle" error={fieldError(error, 'district')}>
              {(props) => <input {...props} name="district" required maxLength={60} />}
            </Field>
            <Field label="Ulica i numer w Krakowie" error={fieldError(error, 'address')}>
              {(props) => <input {...props} name="address" required maxLength={140} />}
            </Field>
            <Field label="Dostęp" error={fieldError(error, 'accessType')}>
              {(props) => <select {...props} name="accessType" required defaultValue="">
                <option value="" disabled>Wybierz rodzaj dostępu</option>
                {Object.entries(accessTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>}
            </Field>
            <Field label="Warunki wejścia" error={fieldError(error, 'accessNote')}>
              {(props) => <input {...props} name="accessNote" required maxLength={160} placeholder="np. potrzebna karta czytelnika" />}
            </Field>
          </div>
          <Field label="Opis miejsca" hint="Napisz, jak można korzystać z przestrzeni. Od 20 do 500 znaków." error={fieldError(error, 'description')}>
            {(props) => <textarea {...props} name="description" rows={4} required minLength={20} maxLength={500} />}
          </Field>
          <fieldset className="check-list">
            <legend>Udogodnienia <span className="muted">(opcjonalnie)</span></legend>
            {Object.entries(amenities).map(([key, label]) => <label key={key}><input name="amenities" type="checkbox" value={key} /> {label}</label>)}
          </fieldset>
          <Field label="Strona miejsca" hint="Link do oficjalnej strony lub informacji o dostępie." error={fieldError(error, 'sourceUrl')}>
            {(props) => <input {...props} name="sourceUrl" type="url" required maxLength={500} placeholder="https://" />}
          </Field>
          <FormError error={error} />
          {feedback && <p className="feedback" role="status">{feedback}</p>}
          <button type="submit" className="primary-button">{busy ? 'Zapisywanie…' : 'Wyślij zgłoszenie'}</button>
        </fieldset>
      </form>
      <aside className="form-panel">
        <h2>Moje zgłoszenia</h2>
        {listError ? <>
          <FormError error={listError} />
          <button type="button" className="text-button" onClick={() => { setListError(null); setRetry(retry + 1) }}>Spróbuj ponownie</button>
        </> : entries === null ? <p role="status">Wczytywanie zgłoszeń…</p>
          : entries.length ? <ul className="submission-list">
            {entries.map(({ place, status }) => <li key={place.id}>
              <strong>{place.name}</strong>
              <span className={`submission-status submission-status--${status}`}>{statuses[status]}</span>
            </li>)}
          </ul> : <p className="muted">Tu pojawią się zgłoszone przez Ciebie miejsca i ich status.</p>}
      </aside>
    </div>
  )
}

export function Moderation({ onPublished, onFailure }: {
  onPublished: (place: Place) => void
  onFailure: (failure: unknown) => void
}) {
  const [pending, setPending] = useState<Place[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [retry, setRetry] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api.pending(controller.signal).then(setPending).catch((failure) => {
      if (controller.signal.aborted) return
      setError(failure)
      onFailure(failure)
    })
    return () => controller.abort()
  }, [retry, onFailure])

  async function decide(place: Place, status: 'published' | 'rejected') {
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      await api.moderate(place.id, status)
      if (status === 'published') onPublished(place)
      setFeedback(status === 'published' ? `Opublikowano: ${place.name}.` : `Odrzucono: ${place.name}.`)
      setPending(null)
      setRetry(retry + 1)
    } catch (failure) {
      setError(failure)
      onFailure(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="moderation-list" aria-label="Zgłoszenia do moderacji">
      <FormError error={error} />
      {error != null && <button type="button" className="secondary-button" onClick={() => {
        setError(null); setPending(null); setRetry(retry + 1)
      }}>Odśwież zgłoszenia</button>}
      {feedback && <p className="feedback" role="status">{feedback}</p>}
      {pending === null && !error && <p role="status">Wczytywanie zgłoszeń…</p>}
      {pending?.length === 0 && <p className="form-panel">Nie ma zgłoszeń oczekujących na decyzję.</p>}
      {pending?.map((place) => <article className="form-panel moderation-item" key={place.id}>
        <h2>{place.name}</h2>
        <p className="muted">{categories[place.category].singular} · {place.district} · {place.address}</p>
        <p>{place.description}</p>
        <p>{accessTypes[place.accessType]} · {place.accessNote}</p>
        {place.amenities.length > 0 && <p>{place.amenities.map((key) => amenities[key]).join(' · ')}</p>}
        <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">Sprawdź źródło</a>
        <div className="actions">
          <button type="button" className="primary-button" disabled={busy} onClick={() => decide(place, 'published')}>Opublikuj</button>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => decide(place, 'rejected')}>Odrzuć</button>
        </div>
      </article>)}
    </section>
  )
}
