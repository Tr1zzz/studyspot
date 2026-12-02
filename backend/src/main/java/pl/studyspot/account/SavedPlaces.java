package pl.studyspot.account;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.studyspot.catalog.Catalog;

@Service
class SavedPlaces {
    private final JdbcClient jdbc;
    private final Catalog catalog;

    SavedPlaces(JdbcClient jdbc, Catalog catalog) {
        this.jdbc = jdbc;
        this.catalog = catalog;
    }

    List<String> ids(long memberId) {
        return jdbc.sql("""
                SELECT saved.place_id
                FROM saved_places saved JOIN places p ON saved.place_id = p.id
                WHERE saved.account_id = :memberId AND p.status = 'published'
                ORDER BY saved.saved_at DESC, saved.place_id
                """)
            .param("memberId", memberId)
            .query(String.class)
            .list();
    }

    void save(long memberId, String id) {
        catalog.requirePublished(id);
        saveAll(memberId, List.of(id));
    }

    void remove(long memberId, String id) {
        jdbc.sql("DELETE FROM saved_places WHERE account_id = :memberId AND place_id = :id")
            .param("memberId", memberId)
            .param("id", id)
            .update();
    }

    @Transactional
    List<String> importBookmarks(long memberId, List<String> ids) {
        if (!ids.isEmpty()) {
            saveAll(memberId, ids);
        }
        return ids(memberId);
    }

    private void saveAll(long memberId, List<String> ids) {
        jdbc.sql("""
                INSERT INTO saved_places (account_id, place_id)
                SELECT :memberId, id FROM places WHERE id IN (:ids) AND status = 'published'
                ON CONFLICT (account_id, place_id) DO NOTHING
                """)
            .param("memberId", memberId)
            .param("ids", ids)
            .update();
    }
}
