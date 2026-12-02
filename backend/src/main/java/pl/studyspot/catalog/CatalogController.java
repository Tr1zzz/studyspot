package pl.studyspot.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pl.studyspot.account.Member;

@RestController
@RequestMapping("/api")
class CatalogController {
    private final Catalog catalog;

    CatalogController(Catalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/places")
    List<Place> places() {
        return catalog.published();
    }

    @GetMapping("/places/{id}")
    Place place(@PathVariable String id) {
        return catalog.published(id);
    }

    @GetMapping("/me/suggestions")
    List<Catalog.Submission> mySuggestions(@AuthenticationPrincipal Member member) {
        return catalog.byMember(member.id());
    }

    @PostMapping("/me/suggestions")
    @ResponseStatus(HttpStatus.CREATED)
    Catalog.Submission submit(@AuthenticationPrincipal Member member, @Valid @RequestBody PlaceSuggestion suggestion) {
        return catalog.submit(member.id(), suggestion);
    }

    @GetMapping("/moderation/suggestions")
    List<Place> pending() {
        return catalog.pending();
    }

    @PutMapping("/moderation/suggestions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void moderate(@PathVariable String id, @Valid @RequestBody Decision request) {
        catalog.moderate(id, request.status());
    }

    record Decision(
        @NotBlank(message = "Podaj decyzję.")
        @Pattern(regexp = "published|rejected", message = "Wybierz publikację lub odrzucenie.")
        String status
    ) {}
}
