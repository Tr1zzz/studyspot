package pl.studyspot.account;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me/saved")
class SavedPlacesController {
    private final SavedPlaces savedPlaces;

    SavedPlacesController(SavedPlaces savedPlaces) {
        this.savedPlaces = savedPlaces;
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void save(@AuthenticationPrincipal Member member, @PathVariable String id) {
        savedPlaces.save(member.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal Member member, @PathVariable String id) {
        savedPlaces.remove(member.id(), id);
    }

    @PostMapping("/import")
    List<String> importBookmarks(@AuthenticationPrincipal Member member, @Valid @RequestBody BookmarkImport request) {
        return savedPlaces.importBookmarks(member.id(), request.ids());
    }

    record BookmarkImport(
        @NotNull(message = "Podaj miejsca do przeniesienia.")
        @Size(max = 100, message = "Jednorazowo można przenieść najwyżej 100 miejsc.")
        List<@NotBlank @Size(max = 64) String> ids
    ) {}
}
