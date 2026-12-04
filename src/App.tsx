import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Compass, Heart, MapPin, Plus, Search, SlidersHorizontal, UserRound } from 'lucide-react'
import { AccountForm } from './Account'
import { api, ApiError } from './api'
import type { Session } from './api'
import { readBookmarks, writeBookmarks } from './bookmarks'
import { ComparisonBar, ComparisonTable, comparisonLimit } from './Comparison'
import { Moderation, Suggestions } from './Contributions'
import { FormError } from './forms'
import { categoryIcons, PlaceCard } from './PlaceCard'
import PlaceDetails from './PlaceDetails'
import Recommendations from './Recommendations'
import { amenities, categories, findPlaces } from './places'
import type { Amenity, Category, Place } from './places'

type ListingView = 'discover' | 'saved'
type View = ListingView | 'compare' | 'recommend' | 'account' | 'suggest' | 'moderation'
const assetBase = import.meta.env.BASE_URL + 'images/'

function placeCount(count: number) {
  if (count === 1) return '1 miejsce'
  const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
  return `${count} ${few ? 'miejsca' : 'miejsc'}`
}

export default function App() {
  const [view, setView] = useState<View>('discover')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [district, setDistrict] = useState('')
  const [amenity, setAmenity] = useState<Amenity | ''>('')
  const [places, setPlaces] = useState<Place[] | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [localIds, setLocalIds] = useState(readBookmarks)
  const [comparisonIds, setComparisonIds] = useState<string[]>([])
  const [comparisonSource, setComparisonSource] = useState<ListingView>('discover')
  const [storageError, setStorageError] = useState(false)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [actionError, setActionError] = useState<unknown>(null)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [activePlace, setActivePlace] = useState<Place | null>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const dialogTrigger = useRef<HTMLButtonElement | null>(null)
  const resumeReview = useRef<{ place: Place; view: View } | null>(null)
  const discover = view === 'discover'
  const knownLocal = localIds.filter((id) => places?.some((place) => place.id === id))
  const savedIds = session?.savedIds ?? knownLocal
  const listing = places ?? []
  const comparisonPlaces = comparisonIds.flatMap((id) => {
    const place = listing.find((candidate) => candidate.id === id)
    return place ? [place] : []
  })
  const visiblePlaces = discover
    ? findPlaces(listing, query, category, district, amenity)
    : listing.filter((place) => savedIds.includes(place.id))
  const districts = [...new Set(listing.map((place) => place.district))].sort((a, b) => a.localeCompare(b, 'pl'))
  const filterActive = Boolean(query.trim() || category !== 'all' || district || amenity)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([api.places(controller.signal), api.session(controller.signal)]).then(([catalog, account]) => {
      if (controller.signal.aborted) return
      setPlaces(catalog)
      setSession(account)
    }).catch((failure) => {
      if (!controller.signal.aborted) setLoadError(failure)
    })
    return () => controller.abort()
  }, [retry])

  const handleFailure = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 401) {
      setSession(null)
      setView((previous) => previous === 'moderation' ? 'account' : previous)
      setActionError(new ApiError(401, 'Sesja wygasła. Zaloguj się ponownie.'))
    }
  }, [])

  function focusResults() {
    resultHeading.current?.focus({ preventScroll: true })
  }

  function navigate(next: View) {
    resumeReview.current = null
    setActionError(null)
    setView(next)
    window.scrollTo(0, 0)
    requestAnimationFrame(focusResults)
  }

  function resetFilters() {
    setQuery('')
    setCategory('all')
    setDistrict('')
    setAmenity('')
    focusResults()
  }

  function toggleComparison(id: string) {
    setComparisonIds((previous) => {
      if (previous.includes(id)) return previous.filter((value) => value !== id)
      return previous.length < comparisonLimit ? [...previous, id] : previous
    })
  }

  function openDetails(place: Place, trigger: HTMLButtonElement) {
    dialogTrigger.current = trigger
    setActionError(null)
    setActivePlace(place)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    focusResults()
    resultHeading.current?.scrollIntoView()
  }

  function updateLocal(next: string[]) {
    setLocalIds(next)
    try {
      writeBookmarks(next)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  async function toggleSaved(id: string) {
    if (busy) return
    const saved = savedIds.includes(id)
    setActionError(null)
    if (!session) {
      updateLocal(saved ? localIds.filter((value) => value !== id) : [...localIds, id])
      if (view === 'saved' && !activePlace) focusResults()
      return
    }

    setBusy(true)
    try {
      await api.setSaved(id, !saved)
      setSession((previous) => previous && {
        ...previous,
        savedIds: saved ? previous.savedIds.filter((value) => value !== id) : [...previous.savedIds, id],
      })
      if (view === 'saved' && !activePlace) focusResults()
    } catch (failure) {
      setActionError(failure)
      handleFailure(failure)
    } finally {
      setBusy(false)
    }
  }

  async function importBookmarks() {
    if (busy) return
    const importing = knownLocal.slice(0, 100)
    setBusy(true)
    setActionError(null)
    try {
      const updated = await api.importSaved(importing)
      if (updated) {
        setSession((previous) => previous && { ...previous, savedIds: updated })
        updateLocal(localIds.filter((id) => !updated.includes(id)))
        focusResults()
      }
    } catch (failure) {
      setActionError(failure)
      handleFailure(failure)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (busy) return
    setBusy(true)
    setActionError(null)
    try {
      await api.logout()
      setSession(null)
    } catch (failure) {
      setActionError(failure)
    } finally {
      setBusy(false)
    }
  }

  function closeDetails() {
    setActivePlace(null)
    setActionError(null)
    requestAnimationFrame(() => {
      const trigger = dialogTrigger.current
      if (trigger?.isConnected) trigger.focus()
      else focusResults()
    })
  }

  function loginForReview() {
    const reviewing = activePlace ? { place: activePlace, view } : null
    setActivePlace(null)
    navigate('account')
    resumeReview.current = reviewing
  }

  function loggedIn(account: Session) {
    setSession(account)
    setActionError(null)
    if (resumeReview.current) {
      const { place, view: returnView } = resumeReview.current
      navigate(returnView)
      setActivePlace(place)
    } else {
      requestAnimationFrame(focusResults)
    }
  }

  const accountForm = places || loadError
    ? <AccountForm onLogin={loggedIn} />
    : <p className="feedback" role="status">Sprawdzanie sesji…</p>
  const nav = (
    <nav className="site-nav" aria-label="Nawigacja główna">
      <button type="button" aria-current={discover ? 'page' : undefined} onClick={() => navigate('discover')}>
        <Compass size={18} aria-hidden="true" /> Odkrywaj
      </button>
      <button type="button" aria-current={view === 'saved' ? 'page' : undefined} onClick={() => navigate('saved')}>
        <Heart size={18} aria-hidden="true" /> Zapisane
        {savedIds.length > 0 && <span className="nav-count">{savedIds.length}</span>}
      </button>
      <button type="button" aria-current={view === 'suggest' ? 'page' : undefined} onClick={() => navigate('suggest')}>
        <Plus size={18} aria-hidden="true" /> Zgłoś miejsce
      </button>
      <button type="button" className="account-nav" aria-current={view === 'account' || view === 'moderation' ? 'page' : undefined}
        onClick={() => navigate('account')}>
        <UserRound size={18} aria-hidden="true" /> {session ? 'Konto' : 'Zaloguj się'}
      </button>
    </nav>
  )

  return (
    <>
      <a className="skip-link" href="#main">Przejdź do treści</a>
      <header className="site-header">
        <div className="container header-inner">
          <button type="button" className="brand" onClick={() => navigate('discover')}>
            <span className="brand-icon"><BookOpen size={20} aria-hidden="true" /></span> StudySpot
          </button>
          {nav}
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}>
        {discover && <section className="hero" aria-labelledby="hero-heading">
          <div className="hero-content">
            <p className="hero-location"><MapPin size={16} aria-hidden="true" /> Kraków</p>
            <h1 id="hero-heading">Znajdź swoje<br /><em>miejsce do nauki.</em></h1>
            <p className="hero-description">Sprawdź, gdzie możesz poczytać, otworzyć laptopa albo spotkać się z zespołem.</p>
            <form className="search-form" role="search" onSubmit={submitSearch}>
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="place-search">Szukaj miejsca, dzielnicy lub udogodnienia</label>
              <input id="place-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nazwa, dzielnica, Wi-Fi…" />
              <button type="submit">Szukaj</button>
            </form>
          </div>
          <figure className="hero-figure">
            <img className="hero-photo" src={assetBase + 'hero.webp'} alt="" width="1120" height="747" fetchPriority="high" />
            <figcaption>Zdjęcie ilustracyjne</figcaption>
          </figure>
        </section>}

        {(discover || view === 'saved') && (
          <section className={discover ? 'catalog' : 'catalog catalog--saved'} aria-labelledby="results-title">
            <div className="catalog-heading">
              <div>
                {discover ? <h2 id="results-title" tabIndex={-1} ref={resultHeading}>Odkrywaj miejsca</h2>
                  : <h1 id="results-title" tabIndex={-1} ref={resultHeading}>Zapisane miejsca</h1>}
                {!discover && <p>{session ? 'Twoja lista jest zapisana na koncie.' : 'Ta lista jest zapisana w tej przeglądarce.'}</p>}
              </div>
              {places && <div className="catalog-heading-actions">
                <p className="result-count" role="status">{placeCount(visiblePlaces.length)}</p>
                {discover && <button type="button" className="secondary-button" onClick={() => navigate('recommend')}>
                  <SlidersHorizontal size={17} aria-hidden="true" /> Dobierz miejsce
                </button>}
              </div>}
            </div>

            {discover && places && <div className="catalog-controls">
              <div className="filter-row" role="group" aria-label="Rodzaj miejsca">
                <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>Wszystkie</button>
                {(Object.keys(categories) as Category[]).map((key) => {
                  const Icon = categoryIcons[key]
                  return <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>
                    <Icon size={16} aria-hidden="true" /> {categories[key].label}
                  </button>
                })}
              </div>
              <div className="filter-selects">
                <label><span className="sr-only">Dzielnica</span>
                  <select value={district} onChange={(event) => setDistrict(event.target.value)}>
                    <option value="">Wszystkie dzielnice</option>
                    {districts.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label><span className="sr-only">Udogodnienie</span>
                  <select value={amenity} onChange={(event) => setAmenity(event.target.value as Amenity | '')}>
                    <option value="">Udogodnienia</option>
                    {Object.entries(amenities).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                {filterActive && <button type="button" className="text-button" onClick={resetFilters}>Wyczyść filtry</button>}
              </div>
            </div>}

            {view === 'saved' && session && knownLocal.length > 0 && <div className="notice-row">
              <p>W tej przeglądarce zapisano też: {placeCount(knownLocal.length)}.</p>
              <button type="button" className="secondary-button" disabled={busy} onClick={importBookmarks}>Przenieś do konta</button>
            </div>}
            {storageError && <p className="feedback feedback--error" role="status">Przeglądarka nie może zapisać lokalnych zmian.</p>}
            {!activePlace && <FormError error={actionError} />}
            {places && (comparisonPlaces.length > 0 || visiblePlaces.length > 0) && (
              <ComparisonBar places={comparisonPlaces} onRemove={toggleComparison}
                onOpen={() => {
                  setComparisonSource(view === 'saved' ? 'saved' : 'discover')
                  navigate('compare')
                }} />
            )}

            {loadError ? <div className="empty-state">
              <h2>Katalog jest chwilowo niedostępny</h2>
              <FormError error={loadError} />
              <button type="button" className="secondary-button" onClick={() => { setLoadError(null); setRetry(retry + 1) }}>Spróbuj ponownie</button>
            </div> : !places ? <div className="empty-state" role="status">Wczytywanie katalogu…</div>
              : visiblePlaces.length > 0 ? <div className="place-grid">
                {visiblePlaces.map((place) => <PlaceCard key={place.id} place={place} saved={savedIds.includes(place.id)}
                  busy={busy} onSave={() => toggleSaved(place.id)} onOpen={(trigger) => openDetails(place, trigger)}
                  compared={comparisonIds.includes(place.id)} comparisonFull={comparisonPlaces.length === comparisonLimit}
                  onCompare={() => toggleComparison(place.id)} />)}
              </div> : <div className="empty-state">
                {discover ? <Search size={27} aria-hidden="true" /> : <Heart size={27} aria-hidden="true" />}
                <h2>{discover ? 'Brak pasujących miejsc' : 'Nie masz zapisanych miejsc'}</h2>
                <p>{discover ? 'Zmień zapytanie lub usuń wybrane filtry.' : 'Dodaj miejsce do listy, klikając serce na jego karcie.'}</p>
                <button type="button" className="secondary-button" onClick={discover ? resetFilters : () => navigate('discover')}>
                  {discover ? 'Pokaż wszystkie miejsca' : 'Odkrywaj miejsca'}
                </button>
              </div>}
          </section>
        )}

        {view === 'recommend' && <section className="subpage" aria-labelledby="study-title">
          <div className="page-heading">
            <h1 id="study-title" tabIndex={-1} ref={resultHeading}>Dobierz miejsce do nauki</h1>
            <p>Ranking uwzględnia potwierdzone udogodnienia. Najważniejsze dla Twojego celu są warte najwięcej punktów.</p>
          </div>
          <Recommendations districts={districts} onOpen={openDetails} />
        </section>}

        {view === 'compare' && <section className="subpage" aria-labelledby="compare-title">
          <div className="page-heading">
            <h1 id="compare-title" tabIndex={-1} ref={resultHeading}>Porównanie miejsc</h1>
          </div>
          <ComparisonTable places={comparisonPlaces} onBack={() => {
            navigate(comparisonSource)
            requestAnimationFrame(() => resultHeading.current?.scrollIntoView())
          }} onOpen={openDetails}
            onRemove={(id) => {
              toggleComparison(id)
              focusResults()
            }} />
        </section>}

        {view === 'account' && <section className="subpage" aria-labelledby="account-title">
          <div className="page-heading">
            <h1 id="account-title" tabIndex={-1} ref={resultHeading}>Konto</h1>
            <p>Zapisuj miejsca na różnych urządzeniach i dziel się opinią po wizycie.</p>
          </div>
          <FormError error={actionError} />
          {session ? <div className="form-panel account-panel">
            <h2>{session.displayName}</h2>
            <div className="account-links">
              <button type="button" className="secondary-button" onClick={() => navigate('saved')}>Zapisane miejsca</button>
              <button type="button" className="secondary-button" onClick={() => navigate('suggest')}>Moje zgłoszenia</button>
              {session.moderator && <button type="button" className="secondary-button" onClick={() => navigate('moderation')}>Moderacja</button>}
              <button type="button" className="text-button" disabled={busy} onClick={logout}>Wyloguj się</button>
            </div>
          </div> : accountForm}
        </section>}

        {view === 'suggest' && <section className="subpage" aria-labelledby="suggest-title">
          <div className="page-heading">
            <h1 id="suggest-title" tabIndex={-1} ref={resultHeading}>Zgłoś miejsce</h1>
            <p>Podaj adres i źródło informacji. Moderator sprawdzi zgłoszenie przed publikacją.</p>
          </div>
          <FormError error={actionError} />
          {session ? <Suggestions onFailure={handleFailure} /> : accountForm}
        </section>}

        {view === 'moderation' && session?.moderator && <section className="subpage" aria-labelledby="moderation-title">
          <div className="page-heading">
            <h1 id="moderation-title" tabIndex={-1} ref={resultHeading}>Moderacja</h1>
            <p>Sprawdź, czy miejsce znajduje się w Krakowie i czy podane informacje zgadzają się ze źródłem.</p>
          </div>
          <Moderation onFailure={handleFailure}
            onPublished={(place) => setPlaces((previous) => previous && [...previous.filter(({ id }) => id !== place.id), place])} />
        </section>}
      </main>
      <footer className="container site-footer">
        <span className="footer-brand"><BookOpen size={18} aria-hidden="true" /> StudySpot</span>
        <p>Projekt studencki · Aplikacje internetowe</p>
      </footer>

      {activePlace && <PlaceDetails key={activePlace.id} place={activePlace} saved={savedIds.includes(activePlace.id)}
        busy={busy} signedIn={Boolean(session)} saveError={actionError} onClose={closeDetails}
        onSave={() => toggleSaved(activePlace.id)} onLogin={loginForReview} onFailure={handleFailure} />}
    </>
  )
}
