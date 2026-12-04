import type { Amenity, Place, PlaceInput, Submission } from './places'

export interface Session {
  displayName: string
  moderator: boolean
  savedIds: string[]
}

export interface Review {
  id: number
  author: string
  rating: number
  body: string
  updatedAt: string
}

export interface Reviews {
  items: Review[]
  ownReview: Review | null
  count: number
  average: number | null
}

export type StudyGoal = 'EXAM' | 'LAPTOP' | 'GROUP'

export interface StudyPreferences {
  goal: StudyGoal
  freeOnly: boolean
  district: string
  requiredAmenity: Amenity | ''
}

export interface StudyRanking {
  primaryAmenity: Amenity
  maxPoints: number
  matches: Array<{
    place: Place
    points: number
    reasons: Array<{ amenity: Amenity; points: number }>
  }>
}

type Csrf = { headerName: string; token: string }
type FormFields = Record<string, string>
let pendingCsrf: Promise<Csrf> | undefined

const errors: Record<number, string> = {
  400: 'Sprawdź dane w formularzu.',
  401: 'Zaloguj się, aby wykonać tę czynność.',
  403: 'Nie udało się potwierdzić uprawnień. Odśwież stronę i spróbuj ponownie.',
  404: 'Nie znaleziono danych.',
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly fields: FormFields = {}) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  const response = await fetch('/api' + path, init)
  if (response.status === 204) return null

  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new ApiError(
      response.status,
      problem?.detail || errors[response.status] || 'Serwer nie mógł zapisać lub odczytać danych.',
      problem?.fields,
    )
  }

  const body = await response.text()
  return body ? JSON.parse(body) as T : null
}

async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const value = await request<T>(path, { signal })
  if (value === null) throw new Error('Niekompletna odpowiedź serwera.')
  return value
}

async function mutate<T>(path: string, method: 'PUT' | 'DELETE' | 'POST', data?: object): Promise<T | null> {
  pendingCsrf ??= read<Csrf>('/csrf').finally(() => { pendingCsrf = undefined })
  const csrf = await pendingCsrf
  const headers = new Headers({ [csrf.headerName]: csrf.token })
  let body: BodyInit | undefined
  if (data instanceof URLSearchParams) {
    body = data
  } else if (data) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(data)
  }
  return request<T>(path, { method, headers, body })
}

function placePath(id: string) {
  return '/places/' + encodeURIComponent(id)
}

export const api = {
  places: (signal?: AbortSignal) => read<Place[]>('/places', signal),
  recommendations: ({ goal, freeOnly, district, requiredAmenity }: StudyPreferences, signal: AbortSignal) =>
    read<StudyRanking>('/recommendations?' + new URLSearchParams({
      goal, freeOnly: String(freeOnly), district, requiredAmenity,
    }), signal),
  session: (signal?: AbortSignal) => request<Session>('/session', { signal }),
  register: (input: { displayName: string; email: string; password: string }) => mutate('/accounts', 'POST', input),
  login: (email: string, password: string) => mutate('/session', 'POST', new URLSearchParams({ email, password })),
  logout: () => mutate('/logout', 'POST'),
  setSaved: (id: string, saved: boolean) => mutate('/me/saved/' + encodeURIComponent(id), saved ? 'PUT' : 'DELETE'),
  importSaved: (ids: string[]) => mutate<string[]>('/me/saved/import', 'POST', { ids }),
  reviews: (id: string, signal?: AbortSignal) => read<Reviews>(placePath(id) + '/reviews', signal),
  saveReview: (id: string, rating: number, body: string) => mutate(placePath(id) + '/review', 'PUT', { rating, body }),
  deleteReview: (id: string) => mutate(placePath(id) + '/review', 'DELETE'),
  suggestions: (signal?: AbortSignal) => read<Submission[]>('/me/suggestions', signal),
  submit: (input: PlaceInput) => mutate<Submission>('/me/suggestions', 'POST', input),
  pending: (signal?: AbortSignal) => read<Place[]>('/moderation/suggestions', signal),
  moderate: (id: string, status: 'published' | 'rejected') =>
    mutate('/moderation/suggestions/' + encodeURIComponent(id), 'PUT', { status }),
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Brak połączenia z aplikacją. Spróbuj ponownie.'
}
