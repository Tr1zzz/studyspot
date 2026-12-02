export const categories = {
  library: { label: 'Biblioteki', singular: 'Biblioteka' },
  cafe: { label: 'Kawiarnie', singular: 'Kawiarnia' },
  cowork: { label: 'Coworking', singular: 'Coworking' },
} as const

export const amenities = {
  wifi: 'Wi-Fi',
  quiet: 'Cicha strefa',
  outlets: 'Gniazdka',
  coffee: 'Kawa',
  group: 'Praca w grupie',
} as const

export const accessTypes = {
  free: 'Bezpłatnie',
  purchase: 'Po zamówieniu',
  paid: 'Płatny wstęp',
} as const

export const statuses = {
  pending: 'Oczekuje na sprawdzenie',
  published: 'Opublikowane',
  rejected: 'Odrzucone',
} as const

export type Category = keyof typeof categories
export type Amenity = keyof typeof amenities
export type AccessType = keyof typeof accessTypes
export type SubmissionStatus = keyof typeof statuses

export interface PlaceInput {
  name: string
  category: Category
  district: string
  address: string
  description: string
  accessType: AccessType
  accessNote: string
  sourceUrl: string
  amenities: readonly Amenity[]
}

export interface Place extends PlaceInput {
  id: string
}

export interface Submission {
  place: Place
  status: SubmissionStatus
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\p{M}\p{Dash_Punctuation}]/gu, '')
    .replaceAll('ł', 'l')
}

export function findPlaces(
  places: readonly Place[],
  query: string,
  category: Category | 'all',
  district: string,
  amenity: Amenity | '',
) {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean)

  return places.filter((place) => {
    if (category !== 'all' && place.category !== category) return false
    if (district && place.district !== district) return false
    if (amenity && !place.amenities.includes(amenity)) return false
    const searchableText = normalizeSearch([
      place.name,
      place.district,
      place.address,
      categories[place.category].label,
      categories[place.category].singular,
      ...place.amenities.map((key) => amenities[key]),
    ].join(' '))
    return terms.every((term) => searchableText.includes(term))
  })
}
