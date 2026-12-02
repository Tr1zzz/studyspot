import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Heart, MapPin, Star, X } from 'lucide-react'
import { api } from './api'
import type { Review, Reviews } from './api'
import { Field, fieldError, FormError } from './forms'
import { PlaceAmenities, PlaceCategory } from './PlaceCard'
import { accessTypes } from './places'
import type { Place } from './places'

const dateFormatter = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeZone: 'Europe/Warsaw' })
const ratingFormatter = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 })

function ReviewsPanel({ placeId, signedIn, onLogin, onFailure }: {
  placeId: string
  signedIn: boolean
  onLogin: () => void
  onFailure: (failure: unknown) => void
}) {
  const [reviews, setReviews] = useState<Reviews | null>(null)
  const [retry, setRetry] = useState(0)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api.reviews(placeId, controller.signal).then(setReviews).catch((failure) => {
      if (!controller.signal.aborted) setLoadError(failure)
    })
    return () => controller.abort()
  }, [placeId, signedIn, retry])

  function refresh(message: string) {
    setNotice(message)
    setLoadError(null)
    setRetry((previous) => previous + 1)
  }

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <div className="section-row">
        <h3 id="reviews-title">Opinie</h3>
        {reviews && reviews.average !== null && <span className="rating"><Star size={16} aria-hidden="true" />
          {ratingFormatter.format(reviews.average)} / 5 <span className="muted">({reviews.count})</span>
        </span>}
      </div>
      {notice && <p className="feedback" role="status">{notice}</p>}
      {loadError ? <>
        <FormError error={loadError} />
        <button type="button" className="text-button" onClick={() => refresh('')}>Wczytaj opinie ponownie</button>
      </> : reviews ? <>
        {reviews.items.length > 0 ? <ul className="review-list">
          {reviews.items.map((review) => <li key={review.id}>
            <div className="section-row">
              <strong>{review.author}</strong>
              <span className="rating"><Star size={15} aria-hidden="true" /> {review.rating} / 5</span>
            </div>
            <time dateTime={review.updatedAt}>{dateFormatter.format(new Date(review.updatedAt))}</time>
            <p>{review.body}</p>
          </li>)}
        </ul> : <p className="muted">Nie ma jeszcze opinii o tym miejscu.</p>}
        {reviews.count > reviews.items.length && <p className="muted">Wyświetlono {reviews.items.length} najnowszych opinii.</p>}
        {signedIn ? <ReviewForm key={reviews.ownReview?.updatedAt ?? 'new'}
          placeId={placeId} review={reviews.ownReview} onChange={refresh} onFailure={onFailure} />
          : <button type="button" className="secondary-button" onClick={onLogin}>Zaloguj się, aby dodać opinię</button>}
      </> : <p role="status" className="muted">Wczytywanie opinii…</p>}
    </section>
  )
}

function ReviewForm({ placeId, review, onChange, onFailure }: {
  placeId: string
  review: Review | null
  onChange: (notice: string) => void
  onFailure: (failure: unknown) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function change(action: () => Promise<unknown>, notice: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
      onChange(notice)
    } catch (failure) {
      setError(failure)
      onFailure(failure)
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void change(() => api.saveReview(placeId, Number(form.get('rating')), String(form.get('body')).trim()), 'Zapisano opinię.')
  }

  return (
    <form className="review-form form-stack" onSubmit={submit}>
      <h4>{review ? 'Twoja opinia' : 'Dodaj opinię'}</h4>
      <fieldset disabled={busy}>
        <Field label="Ocena" error={fieldError(error, 'rating')}>
          {(props) => <select {...props} name="rating" required defaultValue={review?.rating ?? ''}>
            <option value="" disabled>Wybierz ocenę</option>
            {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
          </select>}
        </Field>
        <Field label="Treść opinii" hint="Wpisz od 10 do 700 znaków." error={fieldError(error, 'body')}>
          {(props) => <textarea {...props} name="body" rows={3} minLength={10} maxLength={700} required defaultValue={review?.body ?? ''} />}
        </Field>
        <FormError error={error} />
        <div className="actions">
          <button type="submit" className="primary-button">{busy ? 'Zapisywanie…' : 'Zapisz opinię'}</button>
          {review && <button type="button" className="secondary-button" onClick={() => change(() => api.deleteReview(placeId), 'Usunięto opinię.')}>Usuń opinię</button>}
        </div>
      </fieldset>
    </form>
  )
}

export default function PlaceDetails({ place, saved, busy, signedIn, saveError, onSave, onClose, onLogin, onFailure }: {
  place: Place
  saved: boolean
  busy: boolean
  signedIn: boolean
  saveError: unknown
  onSave: () => void
  onClose: () => void
  onLogin: () => void
  onFailure: (failure: unknown) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      if (element.open) element.close()
    }
  }, [])

  const mapQuery = encodeURIComponent(`${place.name}, ${place.address}, Kraków`)

  return (
    <dialog ref={dialog} className="place-dialog" aria-labelledby="place-title" onCancel={(event) => {
      event.preventDefault()
      onClose()
    }}>
      <div className="dialog-intro">
        <button type="button" autoFocus className="icon-button dialog-close" aria-label="Zamknij szczegóły" onClick={onClose}>
          <X size={21} aria-hidden="true" />
        </button>
        <PlaceCategory category={place.category} />
        <h2 id="place-title">{place.name}</h2>
        <p className="district"><MapPin size={16} aria-hidden="true" /> {place.address}, Kraków</p>
      </div>
      <div className="dialog-body">
        <p>{place.description}</p>
        <dl className="access">
          <dt>Dostęp</dt><dd><strong>{accessTypes[place.accessType]}</strong><br />{place.accessNote}</dd>
        </dl>
        <PlaceAmenities place={place} />
        <div className="actions place-actions">
          <button type="button" className="secondary-button" aria-pressed={saved} disabled={busy} onClick={onSave}>
            <Heart size={18} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" /> {saved ? 'W zapisanych' : 'Zapisz miejsce'}
          </button>
          <a href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noopener noreferrer">
            Mapa
          </a>
          <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">Strona miejsca</a>
        </div>
        <FormError error={saveError} />
        <ReviewsPanel placeId={place.id} signedIn={signedIn} onLogin={onLogin} onFailure={onFailure} />
      </div>
    </dialog>
  )
}
