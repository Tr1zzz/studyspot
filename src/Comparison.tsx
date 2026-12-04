import { useRef, useState } from 'react'
import { Scale, X } from 'lucide-react'
import { accessTypes, amenities, categories } from './places'
import type { Amenity, Place } from './places'

export const comparisonLimit = 3

export function ComparisonBar({ places, onOpen, onRemove }: {
  places: Place[]
  onOpen: () => void
  onRemove: (id: string) => void
}) {
  const count = places.length
  const full = count === comparisonLimit
  const openButton = useRef<HTMLButtonElement>(null)

  return (
    <div className="compare-bar">
      <div className="compare-selection">
        <p role="status">
          <Scale size={18} aria-hidden="true" />
          <strong>{count} z {comparisonLimit} do porównania.</strong>
          {full ? ' Usuń miejsce, aby wybrać inne.' : count < 2 ? ' Wybierz co najmniej dwa miejsca.' : ''}
        </p>
        {count > 0 && <ul aria-label="Miejsca wybrane do porównania">
          {places.map((place) => <li key={place.id}>
            <button type="button" className="compare-chip" aria-label={`Usuń z porównania: ${place.name}`}
              onClick={() => {
                openButton.current?.focus()
                onRemove(place.id)
              }}>
              {place.name} <X size={15} aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
      </div>
      <button ref={openButton} type="button" className="primary-button compare-open" aria-disabled={count < 2}
        onClick={() => { if (count >= 2) onOpen() }}>
        Porównaj miejsca
      </button>
    </div>
  )
}

export function ComparisonTable({ places, onBack, onOpen, onRemove }: {
  places: Place[]
  onBack: () => void
  onOpen: (place: Place, button: HTMLButtonElement) => void
  onRemove: (id: string) => void
}) {
  const [differencesOnly, setDifferencesOnly] = useState(false)
  const rows = [
    { label: 'Kategoria', values: places.map((place) => categories[place.category].singular) },
    { label: 'Dzielnica', values: places.map((place) => place.district) },
    { label: 'Adres', values: places.map((place) => place.address) },
    { label: 'Dostęp', values: places.map((place) => `${accessTypes[place.accessType]}\n${place.accessNote}`) },
    ...(Object.keys(amenities) as Amenity[]).map((amenity) => ({
      label: amenities[amenity],
      values: places.map((place) => place.amenities.includes(amenity) ? 'Potwierdzone' : null),
    })),
  ]
  const visibleRows = differencesOnly ? rows.filter(({ values }) => new Set(values).size > 1) : rows

  return (
    <>
      <div className="compare-tools">
        <button type="button" className="secondary-button" onClick={onBack}>Wróć do listy</button>
        {places.length >= 2 && <label className="compare-filter">
          <input type="checkbox" checked={differencesOnly} onChange={(event) => setDifferencesOnly(event.target.checked)} />
          Tylko różnice
        </label>}
      </div>
      {places.length < 2 ? (
        <div className="empty-state">
          <p>Dodaj co najmniej dwa miejsca z katalogu, aby je porównać.</p>
          {places.map((place) => <button key={place.id} type="button" className="text-button"
            onClick={() => onRemove(place.id)}>Usuń z porównania: {place.name}</button>)}
        </div>
      ) : (
        <>
          <p id="compare-hint" className="compare-hint muted">Na wąskim ekranie przesuń tabelę w poziomie, aby zobaczyć wszystkie miejsca.</p>
          <div className="compare-scroll" role="region" aria-label="Tabela porównania" aria-describedby="compare-hint" tabIndex={0}>
            <table className="compare-table">
              <caption className="sr-only">Warunki nauki w wybranych miejscach</caption>
              <thead>
                <tr>
                  <th scope="col">Warunki</th>
                  {places.map((place) => <th key={place.id} scope="col">
                    <span className="compare-place-name">{place.name}</span>
                    <div className="compare-place-actions">
                      <button type="button" className="text-button"
                        aria-label={`Zobacz szczegóły: ${place.name}`}
                        onClick={(event) => onOpen(place, event.currentTarget)}>Szczegóły</button>
                      <button type="button" className="icon-button" aria-label={`Usuń z porównania: ${place.name}`}
                        onClick={() => onRemove(place.id)}><X size={17} aria-hidden="true" /></button>
                    </div>
                  </th>)}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ label, values }) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((value, index) => <td key={places[index].id} className={value === null ? 'muted' : undefined}>
                      {value ?? 'Brak danych'}
                    </td>)}
                  </tr>
                ))}
                {visibleRows.length === 0 && <tr><td colSpan={places.length + 1}>Brak różnic w dostępnych danych.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="compare-note muted">„Brak danych” oznacza, że udogodnienie nie zostało potwierdzone.</p>
        </>
      )}
    </>
  )
}
