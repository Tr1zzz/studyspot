package pl.studyspot.account;

import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

public final class Member extends User {
    private final long id;
    private final String displayName;
    private final boolean moderator;

    Member(long id, String email, String displayName, String passwordHash, String role) {
        super(email, passwordHash, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
        this.id = id;
        this.displayName = displayName;
        this.moderator = "ADMIN".equals(role);
    }

    public long id() {
        return id;
    }

    public String displayName() {
        return displayName;
    }

    public boolean moderator() {
        return moderator;
    }
}
