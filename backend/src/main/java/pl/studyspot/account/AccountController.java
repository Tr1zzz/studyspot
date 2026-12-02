package pl.studyspot.account;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class AccountController {
    private final Accounts accounts;
    private final SavedPlaces savedPlaces;

    AccountController(Accounts accounts, SavedPlaces savedPlaces) {
        this.accounts = accounts;
        this.savedPlaces = savedPlaces;
    }

    @GetMapping("/csrf")
    Csrf csrf(@RequestAttribute("_csrf") CsrfToken token) {
        return new Csrf(token.getHeaderName(), token.getToken());
    }

    @GetMapping("/session")
    ResponseEntity<Session> session(@AuthenticationPrincipal Member member) {
        if (member == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(new Session(member.displayName(), member.moderator(), savedPlaces.ids(member.id())));
    }

    @PostMapping("/accounts")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Registration registration) {
        accounts.register(registration);
    }

    record Csrf(String headerName, String token) {}
    record Session(String displayName, boolean moderator, List<String> savedIds) {}
}
