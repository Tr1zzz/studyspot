package pl.studyspot.account;

import jakarta.validation.Validator;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import pl.studyspot.web.ApiException;

@Service
class Accounts implements UserDetailsService {
    private final JdbcClient jdbc;
    private final PasswordEncoder passwords;

    Accounts(JdbcClient jdbc, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    @Override
    public Member loadUserByUsername(String email) {
        return jdbc.sql("SELECT id, email, display_name, password_hash, role FROM accounts WHERE email = :email")
            .param("email", normalizeEmail(email))
            .query((row, index) -> new Member(
                row.getLong("id"), row.getString("email"), row.getString("display_name"),
                row.getString("password_hash"), row.getString("role")
            ))
            .optional()
            .orElseThrow(() -> new UsernameNotFoundException("Konto nie istnieje."));
    }

    void register(Registration registration) {
        validateCredentials(registration);
        if (!insert(registration, "MEMBER")) {
            throw new ApiException(HttpStatus.CONFLICT, "Na ten adres e-mail zarejestrowano już konto.");
        }
    }

    @Bean
    ApplicationRunner initializeModerator(
        @Value("${studyspot.admin.email}") String email,
        @Value("${studyspot.admin.password}") String password,
        Validator validator
    ) {
        return arguments -> {
            if (email.isBlank() && password.isEmpty()) {
                return;
            }

            var registration = new Registration("Moderator", email.strip(), password);
            if (!validator.validate(registration).isEmpty()) {
                throw new IllegalStateException("Ustaw poprawny adres e-mail i hasło moderatora.");
            }
            validateCredentials(registration);
            if (!insert(registration, "ADMIN") && !loadUserByUsername(email).moderator()) {
                throw new IllegalStateException("Adres moderatora należy już do zwykłego konta.");
            }
        };
    }

    private boolean insert(Registration registration, String role) {
        return jdbc.sql("""
                INSERT INTO accounts (display_name, email, password_hash, role)
                VALUES (:name, :email, :password, :role)
                ON CONFLICT (email) DO NOTHING
                """)
            .param("name", registration.displayName().strip())
            .param("email", normalizeEmail(registration.email()))
            .param("password", passwords.encode(registration.password()))
            .param("role", role)
            .update() == 1;
    }

    private static void validateCredentials(Registration registration) {
        if (registration.displayName().strip().length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Nazwa wyświetlana musi mieć co najmniej 2 znaki.");
        }
        if (!passwordFitsBcrypt(registration.password())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hasło może zajmować najwyżej 72 bajty. Użyj krótszego hasła.");
        }
        if (normalizeEmail(registration.email()).length() > 254) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Adres e-mail jest za długi.");
        }
    }

    static boolean passwordFitsBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    private static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
