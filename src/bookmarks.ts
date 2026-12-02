const storageKey = 'studyspot:saved-places'

export function readBookmarks(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(stored)) {
      return Array.from(new Set(stored.filter((value): value is string => typeof value === 'string')))
    }
  } catch {
    // Katalog pozostaje dostępny po uszkodzeniu lub zablokowaniu zapisu w przeglądarce.
  }
  return []
}

export function writeBookmarks(ids: string[]) {
  localStorage.setItem(storageKey, JSON.stringify(ids))
}
