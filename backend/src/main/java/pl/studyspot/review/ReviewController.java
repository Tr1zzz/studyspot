package pl.studyspot.review;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pl.studyspot.account.Member;

@RestController
@RequestMapping("/api/places/{id}")
class ReviewController {
    private final Reviews reviews;

    ReviewController(Reviews reviews) {
        this.reviews = reviews;
    }

    @GetMapping("/reviews")
    Reviews.Overview reviews(@PathVariable String id, @AuthenticationPrincipal Member member) {
        return reviews.overview(id, member == null ? null : member.id());
    }

    @PutMapping("/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void save(@PathVariable String id, @AuthenticationPrincipal Member member, @Valid @RequestBody Input input) {
        reviews.save(id, member.id(), input.rating(), input.body());
    }

    @DeleteMapping("/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable String id, @AuthenticationPrincipal Member member) {
        reviews.remove(id, member.id());
    }

    record Input(
        @NotNull(message = "Wybierz ocenę.")
        @Min(value = 1, message = "Minimalna ocena to 1.")
        @Max(value = 5, message = "Maksymalna ocena to 5.")
        Integer rating,

        @NotBlank(message = "Napisz opinię.")
        @Size(min = 10, max = 700, message = "Wpisz od 10 do 700 znaków.")
        String body
    ) {}
}
