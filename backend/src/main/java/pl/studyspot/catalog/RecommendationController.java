package pl.studyspot.catalog;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RecommendationController {
    private final Catalog catalog;

    RecommendationController(Catalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/api/recommendations")
    StudyMatcher.Ranking recommend(
        @RequestParam StudyMatcher.Goal goal,
        @RequestParam(defaultValue = "false") boolean freeOnly,
        @RequestParam(defaultValue = "") @Size(max = 60) String district,
        @RequestParam(defaultValue = "") @Pattern(regexp = "(?:wifi|quiet|outlets|coffee|group)?") String requiredAmenity
    ) {
        return StudyMatcher.rank(
            catalog.published(), goal, new StudyMatcher.Conditions(freeOnly, district.strip(), requiredAmenity)
        );
    }
}
