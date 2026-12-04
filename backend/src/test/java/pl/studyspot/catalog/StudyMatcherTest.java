package pl.studyspot.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class StudyMatcherTest {
    @Test
    void appliesGoalWeightsAndReportsOnlyConfirmedReasons() {
        Place readingRoom = place("r", "Czytelnia", "free", "Stare Miasto", "quiet", "outlets");
        Place cafe = place("c", "Kawiarnia", "purchase", "Stare Miasto", "wifi", "coffee");
        var noRestrictions = new StudyMatcher.Conditions(false, "", "");

        var exam = StudyMatcher.rank(List.of(cafe, readingRoom), StudyMatcher.Goal.EXAM, noRestrictions);
        assertThat(exam.matches()).extracting(StudyMatcher.Match::place).containsExactly(readingRoom, cafe);
        assertThat(exam.matches()).extracting(StudyMatcher.Match::points).containsExactly(9, 1);
        assertThat(exam.matches().getFirst().reasons().stream().map(StudyMatcher.Weight::amenity))
            .containsExactly("quiet", "outlets");

        var laptop = StudyMatcher.rank(List.of(cafe, readingRoom), StudyMatcher.Goal.LAPTOP, noRestrictions);
        assertThat(laptop.matches()).extracting(StudyMatcher.Match::place).containsExactly(cafe, readingRoom);
        assertThat(laptop.matches()).extracting(StudyMatcher.Match::points).containsExactly(6, 4);
    }

    @Test
    void appliesEveryRequiredConditionBeforeScoring() {
        Place eligible = place("eligible", "Czytelnia", "free", "Stare Miasto", "quiet", "wifi");
        Place unknown = place("unknown", "Biblioteka", "free", "Stare Miasto", "quiet", "outlets");
        Place paid = place("paid", "Coworking", "paid", "Stare Miasto", "quiet", "wifi", "outlets");
        Place elsewhere = place("elsewhere", "Pracownia", "free", "Zabłocie", "quiet", "wifi", "outlets");
        var conditions = new StudyMatcher.Conditions(true, "Stare Miasto", "wifi");

        var ranking = StudyMatcher.rank(List.of(paid, unknown, elsewhere, eligible), StudyMatcher.Goal.EXAM, conditions);
        assertThat(ranking.matches()).extracting(StudyMatcher.Match::place).containsExactly(eligible);
    }

    @Test
    void omitsPlacesWithoutPointsAndBreaksTiesAlphabetically() {
        Place first = place("first", "Arteteka", "free", "Stare Miasto", "group");
        Place second = place("second", "Zabłocie", "paid", "Zabłocie", "group");
        Place unrelated = place("unrelated", "Biblioteka", "free", "Stare Miasto", "quiet");

        var ranking = StudyMatcher.rank(List.of(second, unrelated, first), StudyMatcher.Goal.GROUP,
            new StudyMatcher.Conditions(false, "", ""));
        assertThat(ranking.matches()).extracting(StudyMatcher.Match::place).containsExactly(first, second);
        assertThat(ranking.matches()).extracting(StudyMatcher.Match::points).containsExactly(6, 6);
    }

    private static Place place(String id, String name, String accessType, String district, String... amenities) {
        return new Place(id, name, "library", district, "ul. Przykładowa 1", "Miejsce testowe",
            accessType, "Sprawdź u operatora.", "https://example.test/warunki", List.of(amenities));
    }
}
