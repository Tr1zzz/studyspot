package pl.studyspot.catalog;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

final class StudyMatcher {
    private StudyMatcher() {}

    static Ranking rank(List<Place> places, Goal goal, Conditions conditions) {
        List<Match> matches = new ArrayList<>();
        for (Place place : places) {
            if (!conditions.accepts(place)) {
                continue;
            }

            List<Weight> reasons = goal.weights.stream()
                .filter(weight -> place.amenities().contains(weight.amenity()))
                .toList();
            if (!reasons.isEmpty()) {
                int points = reasons.stream().mapToInt(Weight::points).sum();
                matches.add(new Match(place, points, reasons));
            }
        }

        Collator polishOrder = Collator.getInstance(Locale.forLanguageTag("pl-PL"));
        matches.sort(Comparator.comparingInt(Match::points).reversed()
            .thenComparing(match -> match.place().name(), polishOrder)
            .thenComparing(match -> match.place().id()));

        return new Ranking(goal.weights.getFirst().amenity(),
            goal.weights.stream().mapToInt(Weight::points).sum(), List.copyOf(matches));
    }

    enum Goal {
        EXAM("quiet", "outlets", "wifi"),
        LAPTOP("wifi", "outlets", "quiet"),
        GROUP("group", "wifi", "outlets");

        private final List<Weight> weights;

        Goal(String primary, String secondary, String extra) {
            weights = List.of(new Weight(primary, 6), new Weight(secondary, 3), new Weight(extra, 1));
        }
    }

    record Conditions(boolean freeOnly, String district, String requiredAmenity) {
        boolean accepts(Place place) {
            return (!freeOnly || "free".equals(place.accessType()))
                && (district.isEmpty() || district.equalsIgnoreCase(place.district()))
                && (requiredAmenity.isEmpty() || place.amenities().contains(requiredAmenity));
        }
    }

    record Weight(String amenity, int points) {}
    record Match(Place place, int points, List<Weight> reasons) {}
    record Ranking(String primaryAmenity, int maxPoints, List<Match> matches) {}
}
