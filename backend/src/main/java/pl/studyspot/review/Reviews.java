package pl.studyspot.review;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import pl.studyspot.catalog.Catalog;
import pl.studyspot.web.ApiException;

@Service
class Reviews {
    private static final String REVIEW_QUERY = """
        SELECT r.id, a.display_name AS author, r.rating, r.body, r.updated_at
        FROM reviews r JOIN accounts a ON a.id = r.account_id
        WHERE r.place_id = :placeId
        """;

    private final JdbcClient jdbc;
    private final Catalog catalog;

    Reviews(JdbcClient jdbc, Catalog catalog) {
        this.jdbc = jdbc;
        this.catalog = catalog;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Overview overview(String placeId, Long memberId) {
        catalog.requirePublished(placeId);
        Rating rating = jdbc.sql("SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average FROM reviews WHERE place_id = :id")
            .param("id", placeId)
            .query((row, index) -> new Rating(row.getLong("count"), row.getBigDecimal("average")))
            .single();
        List<Review> latest = query(placeId, " ORDER BY r.updated_at DESC, r.id DESC LIMIT 20").list();
        Review own = memberId == null ? null : jdbc.sql(REVIEW_QUERY + " AND r.account_id = :memberId")
            .param("placeId", placeId)
            .param("memberId", memberId)
            .query(Review.class)
            .optional()
            .orElse(null);
        return new Overview(latest, own, rating.count(), rating.average());
    }

    void save(String placeId, long memberId, int rating, String text) {
        catalog.requirePublished(placeId);
        String body = text.strip();
        if (body.length() < 10) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Opinia musi mieć co najmniej 10 znaków.");
        }

        jdbc.sql("""
                INSERT INTO reviews (place_id, account_id, rating, body)
                VALUES (:placeId, :memberId, :rating, :body)
                ON CONFLICT (account_id, place_id) DO UPDATE
                SET rating = EXCLUDED.rating, body = EXCLUDED.body, updated_at = now()
                WHERE (reviews.rating, reviews.body) IS DISTINCT FROM (EXCLUDED.rating, EXCLUDED.body)
                """)
            .param("placeId", placeId)
            .param("memberId", memberId)
            .param("rating", rating)
            .param("body", body)
            .update();
    }

    void remove(String placeId, long memberId) {
        catalog.requirePublished(placeId);
        jdbc.sql("DELETE FROM reviews WHERE place_id = :placeId AND account_id = :memberId")
            .param("placeId", placeId)
            .param("memberId", memberId)
            .update();
    }

    private JdbcClient.MappedQuerySpec<Review> query(String placeId, String suffix) {
        return jdbc.sql(REVIEW_QUERY + suffix).param("placeId", placeId).query(Review.class);
    }

    record Rating(long count, BigDecimal average) {}
    record Review(long id, String author, int rating, String body, OffsetDateTime updatedAt) {}
    record Overview(List<Review> items, Review ownReview, long count, BigDecimal average) {}
}
