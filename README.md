# StudySpot

Projekt z przedmiotu **Aplikacje internetowe**. Autor projektu — Davyd Chuiko.

StudySpot pomaga studentom znaleźć miejsce do nauki w Krakowie. Katalog obejmuje czytelnie, kawiarnie i przestrzenie coworkingowe. Przy każdym miejscu można sprawdzić adres, warunki wejścia, dostępne udogodnienia oraz źródło informacji.

Porównywarka zestawia do trzech miejsc obok siebie. Można ograniczyć tabelę do wierszy z różnicami. Wybrane miejsca pozostają w porównywarce do odświeżenia strony. [Przykładowe porównanie](docs/porownanie.webp)

Funkcja **Dobierz miejsce** tworzy ranking pod kątem przygotowania do egzaminu, pracy z laptopem lub spotkania grupowego. Przy każdym wyniku widać, które udogodnienia dały mu punkty. [Przykładowy ranking](docs/dopasowanie.webp)

![Katalog miejsc z wyszukiwarką i filtrami](docs/podglad.webp)

## Uruchomienie

Potrzebne są Docker i Docker Compose. W katalogu projektu uruchom:

```sh
docker compose up --build
```

Otwórz [http://localhost:8080](http://localhost:8080). Pierwsza kompilacja pobiera obrazy i zależności. Flyway tworzy tabele i wczytuje sześć udokumentowanych miejsc przy pierwszym uruchomieniu bazy. Dane kont, zapisów, opinii i zgłoszeń pozostają w wolumenie PostgreSQL po zatrzymaniu i ponownym uruchomieniu.

Port można zmienić przez `STUDYSPOT_PORT`. Domyślna konfiguracja jest przeznaczona do pokazu lokalnego, a Docker udostępnia aplikację przez interfejs loopback. Zatrzymanie środowiska:

```sh
docker compose down
```

### Konto moderatora

Do pokazania moderacji skopiuj `.env.example` do `.env` przed uruchomieniem. Ustaw własny adres `STUDYSPOT_ADMIN_EMAIL` i hasło `STUDYSPOT_ADMIN_PASSWORD` (minimum 10 znaków). Przy starcie aplikacja utworzy konto moderatora, jeśli podany adres jest wolny. Zwykłe konto nie zostanie automatycznie podniesione do roli moderatora. Hasło istniejącego moderatora pozostaje takie, jakie ustalono przy tworzeniu tego konta.

## Scenariusz demonstracji

1. Wpisz `zablocie`. Wybierz kategorię **Coworking**, otwórz szczegóły **Cluster Zabłocie** i sprawdź adres, warunki wejścia i odnośnik do źródła.
2. Wyczyść filtry i wybierz **Porównaj** na kartach **Cafe Tektura**, **Czytelnia Główna WBP** i **Cluster Zabłocie**. Otwórz porównanie i włącz **Tylko różnice**, aby zestawić warunki wejścia, dzielnice i udogodnienia.
3. Kliknij **Dobierz miejsce**, wybierz **Przygotowanie do egzaminu**, wymagaj **Cichej strefy** i zaznacz **Tylko bezpłatny wstęp**. Czytelnia Główna WBP otrzyma 6 punktów za potwierdzoną cichą strefę. Zmień cel na **Praca z laptopem**, wybierz Wi-Fi i wyłącz ograniczenie do bezpłatnego wstępu. W wynikach pojawi się Cafe Tektura.
4. Zapisz miejsce jako gość. Załóż konto, a w zakładce **Zapisane** wybierz **Przenieś do konta**. Zaloguj się na to samo konto w innym oknie i pokaż zsynchronizowaną listę.
5. Na karcie miejsca wystaw ocenę i napisz opinię. Pokaż, że po odświeżeniu możesz ją edytować. Inne konta mogą czytać Twoją opinię, a edycja i usuwanie należą do autora.
6. Użyj formularza **Zgłoś miejsce**, aby podać dane kolejnej przestrzeni w Krakowie wraz ze źródłem. Dla swojego zgłoszenia zobaczysz status **Oczekuje na sprawdzenie**.
7. Otwórz osobne okno, zaloguj się jako moderator i wybierz **Konto → Moderacja**. Opublikuj lub odrzuć zgłoszenie. Opublikowane miejsce jest widoczne w katalogu i może pojawić się w rankingu, jeśli pasuje do wybranych warunków. Autor może sprawdzić decyzję w **Moich zgłoszeniach**.

## Jak działa aplikacja

| Warstwa | Technologia i odpowiedzialność |
| --- | --- |
| Interfejs | React, TypeScript, CSS, Vite. Przeszukuje katalog i łączy filtry kategorii, dzielnicy i udogodnienia. |
| API | Java 25, Spring Boot, Spring Security i Spring JDBC. Obsługuje sesje, walidację, autoryzację i operacje na danych. |
| Baza | PostgreSQL 17 i Flyway. Klucze obce oraz ograniczenia unikatowe pilnują spójności zapisów i zasady jednej opinii użytkownika na miejsce. |
| Uruchomienie | Docker Compose. Zbudowany frontend jest serwowany przez Spring Boot na tym samym adresie co API. |

Gość zapisuje miejsca w przeglądarce. Po zalogowaniu może je przenieść do konta. Operacja jest powtarzalna i pomija nieistniejące identyfikatory. Przykładowe miejsca z pierwszego prototypu zostały zastąpione rzeczywistymi lokalami.

Logowanie wykorzystuje sesję w ciasteczku `HttpOnly`. Zapisy są chronione tokenem CSRF, a hasła są haszowane przy użyciu BCrypt. Uprawnienia do moderacji i zapisu są sprawdzane przez API. W katalogu widnieją zatwierdzone miejsca, a w opiniach wyświetlają się nazwy autorów bez ich adresów e-mail.

### Punktacja w rankingu

Spring Boot pobiera opublikowane miejsca i najpierw sprawdza wskazane wymagania dotyczące dzielnicy, udogodnienia oraz bezpłatnego wstępu. Następnie sumuje punkty za potwierdzone cechy zgodnie z wybranym celem.

| Cel | 6 pkt | 3 pkt | 1 pkt |
| --- | --- | --- | --- |
| Przygotowanie do egzaminu | Cicha strefa | Gniazdka | Wi-Fi |
| Praca z laptopem | Wi-Fi | Gniazdka | Cicha strefa |
| Spotkanie grupowe | Praca w grupie | Wi-Fi | Gniazdka |

Brak potwierdzenia oznacza zero punktów za daną cechę. Ranking pomija miejsca bez punktów. Wyniki z tą samą punktacją są uporządkowane alfabetycznie. API zwraca przy każdym miejscu listę punktowanych cech, na podstawie której interfejs wyświetla uzasadnienie.

### Najważniejsze endpointy

| Metoda i ścieżka | Zastosowanie |
| --- | --- |
| `GET /api/places`, `GET /api/places/{id}` | Publiczny katalog i szczegóły zatwierdzonego miejsca |
| `GET /api/recommendations?goal=EXAM` | Ranking i uzasadnienia. Cele to `EXAM`, `LAPTOP` i `GROUP`. Parametry opcjonalne to `freeOnly`, `district` i `requiredAmenity`. |
| `GET /api/csrf` | Token do żądań zmieniających stan |
| `POST /api/accounts`, `GET/POST /api/session`, `POST /api/logout` | Rejestracja, odczyt sesji, logowanie i wylogowanie |
| `PUT/DELETE /api/me/saved/{id}`, `POST /api/me/saved/import` | Zapisy i przeniesienie zapisów gościa |
| `GET /api/places/{id}/reviews`, `PUT/DELETE /api/places/{id}/review` | Odczyt opinii i zmiana własnej opinii |
| `GET/POST /api/me/suggestions` | Status własnych zgłoszeń oraz przesłanie nowego miejsca |
| `GET /api/moderation/suggestions`, `PUT /api/moderation/suggestions/{id}` | Kolejka zgłoszeń i decyzja moderatora |

`POST /api/session` przyjmuje pola `email` i `password` w formacie `application/x-www-form-urlencoded`. Pozostałe żądania z treścią używają JSON. Do zapisu trzeba przekazać token pod nazwą nagłówka zwróconą przez `GET /api/csrf` i zachować ciasteczko sesji.

## Praca nad kodem i testy

```sh
npm ci
npm run build
mvn -f backend/pom.xml verify
```

Do tych poleceń potrzebne są Node.js 24 LTS, JDK 25 i Maven. Testy jednostkowe sprawdzają punktację, wymagania i rozstrzyganie remisów. Testy integracyjne uruchamiają oddzielny PostgreSQL w Testcontainers i wymagają aktywnego Dockera. Sprawdzają rejestrację, sesję i CSRF, dostęp do katalogu i rankingu, izolację ulubionych, własność opinii i oba wyniki moderacji.

Przy pracy nad interfejsem uruchom aplikację Compose na porcie 8080, a następnie `npm run dev`. Serwer Vite przekazuje żądania `/api` do aplikacji. Zmiany backendu w Compose wymagają ponownego zbudowania obrazu.

## Źródła katalogu

Adresy i warunki korzystania pochodzą ze stron miejsc. Aktualne godziny, regulaminy i ceny są dostępne u operatorów.

- [Wojewódzka Biblioteka Publiczna w Krakowie](https://www.rajska.info/pomoc) i [Arteteka](https://www.rajska.info/pl/arteteka)
- [Cafe Tektura](https://tektura.eatbu.com/?lang=pl) i [Café Lisboa](https://www.cafelisboa.pl/pl/menu)
- [Cluster Zabłocie](https://www.clusteroffices.com/locations/krakow-zablocie) i [Cluster Stare Podgórze](https://www.clusteroffices.com/locations/krakow-stare-podgorze)

Grafika w nagłówku jest ilustracją wygenerowaną za pomocą ImageGen. Przedstawia wymyśloną czytelnię i jest oznaczona w interfejsie.
