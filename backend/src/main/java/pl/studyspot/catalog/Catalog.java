package pl.studyspot.catalog;

import java.net.URI;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.SqlArrayValue;
import org.springframework.stereotype.Service;
import pl.studyspot.web.ApiException;

@Service
public class Catalog {
    private static final String PLACE_COLUMNS =
        "id, name, category, district, address, description, access_type, access_note, source_url, amenities";

    private final JdbcClient jdbc;

    Catalog(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Place> published() {
        return jdbc.sql("SELECT " + PLACE_COLUMNS + " FROM places WHERE status = 'published' ORDER BY created_at, id")
            .query((row, index) -> readPlace(row))
            .list();
    }

    Place published(String id) {
        return jdbc.sql("SELECT " + PLACE_COLUMNS + " FROM places WHERE id = :id AND status = 'published'")
            .param("id", id)
            .query((row, index) -> readPlace(row))
            .optional()
            .orElseThrow(Catalog::placeNotFound);
    }

    public void requirePublished(String id) {
        boolean exists = jdbc.sql("SELECT EXISTS (SELECT 1 FROM places WHERE id = :id AND status = 'published')")
            .param("id", id)
            .query(Boolean.class)
            .single();
        if (!exists) {
            throw placeNotFound();
        }
    }

    Submission submit(long memberId, PlaceSuggestion suggestion) {
        String description = suggestion.description().strip();
        if (description.length() < 20) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Opis musi mieć co najmniej 20 znaków.");
        }

        String source = validateSource(suggestion.sourceUrl().strip());
        String id = UUID.randomUUID().toString();
        String[] amenities = suggestion.amenities().stream().distinct().toArray(String[]::new);
        return jdbc.sql("""
                INSERT INTO places (id, name, category, district, address, description,
                    access_type, access_note, source_url, amenities, status, submitted_by)
                VALUES (:id, :name, :category, :district, :address, :description,
                    :accessType, :accessNote, :source, :amenities, 'pending', :memberId)
                ON CONFLICT DO NOTHING
                RETURNING
                """ + PLACE_COLUMNS)
            .param("id", id)
            .param("name", suggestion.name().strip())
            .param("category", suggestion.category())
            .param("district", suggestion.district().strip())
            .param("address", suggestion.address().strip())
            .param("description", description)
            .param("accessType", suggestion.accessType())
            .param("accessNote", suggestion.accessNote().strip())
            .param("source", source)
            .param("amenities", new SqlArrayValue("text", (Object[]) amenities))
            .param("memberId", memberId)
            .query((row, index) -> new Submission(readPlace(row), "pending"))
            .optional()
            .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "Miejsce o tej nazwie i adresie już istnieje."));
    }

    List<Submission> byMember(long memberId) {
        return jdbc.sql("SELECT " + PLACE_COLUMNS + ", status FROM places WHERE submitted_by = :memberId"
                        + " ORDER BY created_at DESC, id LIMIT 100")
            .param("memberId", memberId)
            .query((row, index) -> new Submission(readPlace(row), row.getString("status")))
            .list();
    }

    List<Place> pending() {
        return jdbc.sql("SELECT " + PLACE_COLUMNS + " FROM places WHERE status = 'pending' ORDER BY created_at, id LIMIT 100")
            .query((row, index) -> readPlace(row))
            .list();
    }

    void moderate(String id, String decision) {
        int changed = jdbc.sql("UPDATE places SET status = :decision WHERE id = :id AND status = 'pending'")
            .param("id", id)
            .param("decision", decision)
            .update();
        if (changed == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "To zgłoszenie nie oczekuje już na decyzję.");
        }
    }

    private static Place readPlace(ResultSet row) throws SQLException {
        var sqlAmenities = row.getArray("amenities");
        try {
            return new Place(
                row.getString("id"), row.getString("name"), row.getString("category"),
                row.getString("district"), row.getString("address"), row.getString("description"),
                row.getString("access_type"), row.getString("access_note"), row.getString("source_url"),
                Arrays.asList((String[]) sqlAmenities.getArray())
            );
        } finally {
            sqlAmenities.free();
        }
    }

    private static String validateSource(String source) {
        try {
            URI uri = URI.create(source);
            if (("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
                && uri.getHost() != null && uri.getUserInfo() == null) {
                return source;
            }
        } catch (IllegalArgumentException ignored) {
            // Niepoprawny adres dostaje ten sam komunikat co niedozwolony protokół.
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "Link do źródła musi być poprawnym adresem HTTP lub HTTPS.");
    }

    private static ApiException placeNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Nie znaleziono miejsca.");
    }

    record Submission(Place place, String status) {}
}
