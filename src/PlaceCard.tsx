import { Coffee, Heart, LibraryBig, MapPin, Plug, UsersRound, VolumeX, Wifi } from 'lucide-react'
import { accessTypes, amenities, categories } from './places'
import type { Category, Place } from './places'

export const categoryIcons = { library: LibraryBig, cafe: Coffee, cowork: UsersRound }
const amenityIcons = { wifi: Wifi, quiet: VolumeX, outlets: Plug, coffee: Coffee, group: UsersRound }

export function PlaceCategory({ category }: { category: Category }) {
  const Icon = categoryIcons[category]
  return (
    <span className={`category-label category-label--${category}`}>
      <Icon size={16} aria-hidden="true" />
      {categories[category].singular}
    </span>
  )
}

export function PlaceAmenities({ place }: { place: Place }) {
  if (!place.amenities.length) return null
  return (
    <ul className="amenities" aria-label="Udogodnienia">
      {place.amenities.map((amenity) => {
        const Icon = amenityIcons[amenity]
        return <li key={amenity}><Icon size={15} aria-hidden="true" /> {amenities[amenity]}</li>
      })}
    </ul>
  )
}

export function PlaceCard({ place, saved, busy, onSave, onOpen }: {
  place: Place
  saved: boolean
  busy: boolean
  onSave: () => void
  onOpen: (trigger: HTMLButtonElement) => void
}) {
  return (
    <article className="place-card">
      <div className="card-top">
        <PlaceCategory category={place.category} />
        <button type="button" className="icon-button" disabled={busy} aria-label={`Ulubione: ${place.name}`}
          aria-pressed={saved} onClick={onSave}>
          <Heart size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="card-body">
        <h3>{place.name}</h3>
        <p className="district"><MapPin size={15} aria-hidden="true" /> {place.address} · {place.district}</p>
        <p className="card-summary">{place.description}</p>
        <div className="card-meta">
          <span className="card-access">{accessTypes[place.accessType]}</span>
          <PlaceAmenities place={place} />
        </div>
        <button type="button" className="card-link" onClick={(event) => onOpen(event.currentTarget)}
          aria-label={`Zobacz szczegóły: ${place.name}`}>Zobacz szczegóły</button>
      </div>
    </article>
  )
}
