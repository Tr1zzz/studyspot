package pl.studyspot;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class StudySpotApiTest {
    private static final String PLACE = "rajska-czytelnia";
    private static final String PASSWORD = "Haslo-testowe-240";
    private static final String ADMIN_EMAIL = "moderator@example.test";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine")
        .withTmpFs(Map.of("/var/lib/postgresql/data", "rw"))
        .withStartupTimeout(Duration.ofMinutes(3));

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("studyspot.admin.email", () -> ADMIN_EMAIL);
        registry.add("studyspot.admin.password", () -> PASSWORD);
    }

    @LocalServerPort
    int port;

    @Autowired
    JdbcClient jdbc;

    @Test
    void publicCatalogueReturnsRealPlacesAnd404ForUnknownPlaces() throws Exception {
        Client guest = new Client();

        JsonNode places = json(guest.get("/api/places"), 200);
        assertThat(places.size()).isGreaterThanOrEqualTo(6);
        assertThat(json(guest.get("/api/places/" + PLACE), 200).path("sourceUrl").asString())
            .isEqualTo("https://www.rajska.info/pomoc");
        assertThat(guest.get("/api/places/brak").statusCode()).isEqualTo(404);
        assertThat(guest.get("/api/session").statusCode()).isEqualTo(204);
    }

    @Test
    void guestCanRankPlacesUsingConfirmedAmenitiesAndRequiredConditions() throws Exception {
        Client guest = new Client();
        String path = "/api/recommendations";
        JsonNode ranking = json(guest.get(path + "?goal=EXAM&district=Stare+Miasto"), 200);
        assertThat(ranking.path("primaryAmenity").asString()).isEqualTo("quiet");
        assertThat(ranking.path("maxPoints").asInt()).isEqualTo(10);
        JsonNode matches = ranking.path("matches");
        assertThat(matches.size()).isEqualTo(2);
        JsonNode first = matches.get(0);
        assertThat(first.path("place").path("id").asString()).isEqualTo(PLACE);
        assertThat(first.path("points").asInt()).isEqualTo(6);
        assertThat(first.path("reasons").get(0).path("amenity").asString()).isEqualTo("quiet");
        assertThat(matches.get(1).path("points").asInt()).isEqualTo(1);

        JsonNode freeWithWifi = json(guest.get(path + "?goal=LAPTOP&freeOnly=true&requiredAmenity=wifi&district=Stare+Miasto"), 200);
        assertThat(freeWithWifi.path("matches").size()).isZero();
        assertThat(guest.get(path + "?goal=INVALID").statusCode()).isEqualTo(400);
        assertThat(guest.get(path + "?goal=EXAM&requiredAmenity=INVALID").statusCode()).isEqualTo(400);
    }

    @Test
    void registrationAndLoginProtectPasswordsAndRotateTheSession() throws Exception {
        Client client = new Client();
        String email = email();
        String password = "ą".repeat(36);
        var registration = Map.of("email", email, "displayName", "Alicja", "password", password);

        assertThat(client.sendWithoutToken("POST", "/api/accounts", registration).statusCode()).isEqualTo(403);
        assertThat(client.write("POST", "/api/accounts", registration).statusCode()).isEqualTo(201);
        var duplicate = Map.of("email", email.toUpperCase(java.util.Locale.ROOT), "displayName", "Alicja", "password", PASSWORD);
        assertThat(client.write("POST", "/api/accounts", duplicate).statusCode()).isEqualTo(409);
        String hash = jdbc.sql("SELECT password_hash FROM accounts WHERE email = :email")
            .param("email", email).query(String.class).single();
        assertThat(hash).startsWith("$2a$12$").isNotEqualTo(password);

        assertThat(client.login(email, "niepoprawne-haslo").statusCode()).isEqualTo(401);
        assertThat(client.login(email, password + "x").statusCode()).isEqualTo(401);
        String anonymousCookie = client.sessionCookie;
        assertThat(client.login(email.toUpperCase(java.util.Locale.ROOT), password).statusCode()).isEqualTo(204);
        assertThat(client.sessionCookie).isNotBlank().isNotEqualTo(anonymousCookie);
        assertThat(json(client.get("/api/session"), 200).path("displayName").asString()).isEqualTo("Alicja");

        assertThat(client.sendWithoutToken("POST", "/api/logout", null).statusCode()).isEqualTo(403);
        assertThat(client.write("POST", "/api/logout", null).statusCode()).isEqualTo(204);
        assertThat(client.get("/api/session").statusCode()).isEqualTo(204);
    }

    @Test
    void savedPlacesAreIdempotentAndScopedToAnAccount() throws Exception {
        String email = email();
        Client owner = member(email);
        Client guest = new Client();
        String path = "/api/me/saved/" + PLACE;

        assertThat(guest.write("PUT", path, null).statusCode()).isEqualTo(401);
        assertThat(owner.sendWithoutToken("PUT", path, null).statusCode()).isEqualTo(403);
        assertThat(owner.write("PUT", path, null).statusCode()).isEqualTo(204);
        assertThat(owner.write("PUT", path, null).statusCode()).isEqualTo(204);
        JsonNode imported = json(owner.write("POST", "/api/me/saved/import",
            Map.of("ids", List.of(PLACE, "arteteka", "arteteka", "nieistniejace"))), 200);
        assertThat(imported.size()).isEqualTo(2);
        assertThat(owner.write("PUT", "/api/me/saved/nieistniejace", null).statusCode()).isEqualTo(404);

        Client anotherBrowser = new Client();
        assertThat(anotherBrowser.login(email, PASSWORD).statusCode()).isEqualTo(204);
        assertThat(json(anotherBrowser.get("/api/session"), 200).path("savedIds")).isEqualTo(imported);
        Client otherMember = member(email());
        assertThat(json(otherMember.get("/api/session"), 200).path("savedIds").size()).isZero();

        assertThat(anotherBrowser.write("DELETE", path, null).statusCode()).isEqualTo(204);
        assertThat(anotherBrowser.write("DELETE", path, null).statusCode()).isEqualTo(204);
        assertThat(json(owner.get("/api/session"), 200).path("savedIds").size()).isEqualTo(1);
    }

    @Test
    void reviewOwnerCanUpdateAndDeleteWithoutAffectingOtherAuthors() throws Exception {
        Client author = member(email());
        Client reader = member(email());
        String place = "/api/places/cafe-tektura";
        String opinion = "Przydatne miejsce do pisania notatek.";
        var valid = Map.of("rating", 4, "body", opinion);

        assertThat(new Client().write("PUT", place + "/review", valid).statusCode()).isEqualTo(401);
        assertThat(author.write("PUT", place + "/review", Map.of("rating", 7, "body", opinion)).statusCode()).isEqualTo(400);
        assertThat(author.write("PUT", place + "/review", valid).statusCode()).isEqualTo(204);
        assertThat(author.write("PUT", place + "/review", Map.of("rating", 5, "body", opinion)).statusCode()).isEqualTo(204);

        assertThat(reader.write("DELETE", place + "/review", null).statusCode()).isEqualTo(204);
        JsonNode publicReviews = json(reader.get(place + "/reviews"), 200);
        assertThat(publicReviews.path("count").asInt()).isEqualTo(1);
        assertThat(publicReviews.path("average").asDouble()).isEqualTo(5.0);
        assertThat(publicReviews.path("items").get(0).path("body").asString()).isEqualTo(opinion);
        assertThat(publicReviews.path("items").get(0).has("email")).isFalse();
        assertThat(publicReviews.path("ownReview").isNull()).isTrue();
        assertThat(json(author.get(place + "/reviews"), 200).path("ownReview").path("rating").asInt()).isEqualTo(5);

        assertThat(author.write("DELETE", place + "/review", null).statusCode()).isEqualTo(204);
        assertThat(json(reader.get(place + "/reviews"), 200).path("count").asInt()).isZero();
    }

    @Test
    void suggestionsRemainPrivateUntilModeratorApprovesThem() throws Exception {
        Client member = member(email());
        Client outsider = member(email());
        Client admin = new Client();
        assertThat(admin.login(ADMIN_EMAIL, PASSWORD).statusCode()).isEqualTo(204);
        assertThat(json(admin.get("/api/session"), 200).path("moderator").asBoolean()).isTrue();

        var bad = suggestion("Testowa biblioteka", "ftp://example.test");
        assertThat(member.write("POST", "/api/me/suggestions", bad).statusCode()).isEqualTo(400);
        var proposal = suggestion("Testowa biblioteka", "https://example.test/czytelnia");
        JsonNode entry = json(member.write("POST", "/api/me/suggestions", proposal), 201);
        String id = entry.path("place").path("id").asString();
        assertThat(entry.path("status").asString()).isEqualTo("pending");
        assertThat(member.write("POST", "/api/me/suggestions", proposal).statusCode()).isEqualTo(409);
        assertThat(outsider.get("/api/places/" + id).statusCode()).isEqualTo(404);
        assertThat(outsider.get("/api/places/" + id + "/reviews").statusCode()).isEqualTo(404);
        assertThat(json(outsider.get("/api/recommendations?goal=EXAM&district=Nowa+Huta"), 200)
            .path("matches").size()).isZero();
        assertThat(json(outsider.get("/api/me/suggestions"), 200).size()).isZero();

        String moderation = "/api/moderation/suggestions/" + id;
        var publish = Map.of("status", "published");
        assertThat(member.get("/api/moderation/suggestions").statusCode()).isEqualTo(403);
        assertThat(member.write("PUT", moderation, publish).statusCode()).isEqualTo(403);
        assertThat(admin.write("PUT", moderation, publish).statusCode()).isEqualTo(204);
        assertThat(admin.write("PUT", moderation, Map.of("status", "rejected")).statusCode()).isEqualTo(409);
        assertThat(outsider.get("/api/places/" + id).statusCode()).isEqualTo(200);
        assertThat(json(outsider.get("/api/recommendations?goal=EXAM&district=Nowa+Huta"), 200)
            .path("matches").get(0).path("place").path("id").asString()).isEqualTo(id);
        assertThat(json(member.get("/api/me/suggestions"), 200).get(0).path("status").asString()).isEqualTo("published");

        var rejected = suggestion("Druga testowa biblioteka", "https://example.test/druga");
        String rejectedId = json(member.write("POST", "/api/me/suggestions", rejected), 201).path("place").path("id").asString();
        assertThat(admin.write("PUT", "/api/moderation/suggestions/" + rejectedId, Map.of("status", "rejected"))
            .statusCode()).isEqualTo(204);
        assertThat(outsider.get("/api/places/" + rejectedId).statusCode()).isEqualTo(404);
    }

    private static Map<String, Object> suggestion(String name, String source) {
        return Map.of(
            "name", name, "category", "library", "district", "Nowa Huta", "address", "os. Przykładowe 1",
            "description", "Stanowiska do samodzielnej pracy i czytania książek.",
            "accessType", "free", "accessNote", "Bezpłatnie po okazaniu karty.", "sourceUrl", source,
            "amenities", List.of("quiet")
        );
    }

    private Client member(String email) throws Exception {
        Client client = new Client();
        assertThat(client.write("POST", "/api/accounts", Map.of("email", email, "displayName", "Student", "password", PASSWORD))
            .statusCode()).isEqualTo(201);
        assertThat(client.login(email, PASSWORD).statusCode()).isEqualTo(204);
        return client;
    }

    private static String email() {
        return UUID.randomUUID() + "@example.test";
    }

    private static JsonNode json(HttpResponse<String> response, int status) {
        assertThat(response.statusCode()).as("HTTP %s: %s", status, response.body()).isEqualTo(status);
        return JSON.readTree(response.body());
    }

    private final class Client {
        private final HttpClient http = HttpClient.newHttpClient();
        private String sessionCookie = "";

        HttpResponse<String> get(String path) throws Exception {
            return send("GET", path, null, null, false);
        }

        HttpResponse<String> write(String method, String path, Object body) throws Exception {
            return send(method, path, body == null ? null : JSON.writeValueAsString(body), "application/json", true);
        }

        HttpResponse<String> sendWithoutToken(String method, String path, Object body) throws Exception {
            return send(method, path, body == null ? null : JSON.writeValueAsString(body), "application/json", false);
        }

        HttpResponse<String> login(String email, String password) throws Exception {
            String form = "email=" + URLEncoder.encode(email, StandardCharsets.UTF_8)
                + "&password=" + URLEncoder.encode(password, StandardCharsets.UTF_8);
            return send("POST", "/api/session", form, "application/x-www-form-urlencoded", true);
        }

        private HttpResponse<String> send(String method, String path, String body, String mediaType, boolean csrf) throws Exception {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(Duration.ofSeconds(15));
            if (csrf) {
                JsonNode token = json(get("/api/csrf"), 200);
                request.header(token.path("headerName").asString(), token.path("token").asString());
            }
            if (!sessionCookie.isEmpty()) {
                request.header("Cookie", sessionCookie);
            }
            if (body != null) {
                request.header("Content-Type", mediaType);
            }
            HttpResponse<String> response = http.send(
                request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString()
            );
            response.headers().firstValue("Set-Cookie").ifPresent(cookie -> sessionCookie = cookie.split(";", 2)[0]);
            return response;
        }
    }
}
