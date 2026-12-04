package pl.studyspot.account;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;

@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12) {
            @Override
            protected boolean matchesNonNull(String rawPassword, String encodedPassword) {
                // BCrypt pomija bajty za limitem podczas porównywania.
                return Accounts.passwordFitsBcrypt(rawPassword) && super.matchesNonNull(rawPassword, encodedPassword);
            }
        };
    }

    @Bean
    SecurityFilterChain browserSecurity(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(requests -> requests
                .requestMatchers(HttpMethod.GET,
                    "/api/csrf", "/api/session", "/api/places", "/api/places/*", "/api/places/*/reviews",
                    "/api/recommendations"
                ).permitAll()
                .requestMatchers(HttpMethod.POST, "/api/session", "/api/accounts", "/api/logout").permitAll()
                .requestMatchers("/api/moderation/**").hasRole("ADMIN")
                .requestMatchers("/api/me/**", "/api/places/*/review").authenticated()
                .requestMatchers("/api/**").denyAll()
                .anyRequest().permitAll()
            )
            .formLogin(login -> login
                .loginPage("/")
                .loginProcessingUrl("/api/session")
                .usernameParameter("email")
                .successHandler((request, response, authentication) -> response.setStatus(HttpServletResponse.SC_NO_CONTENT))
                .failureHandler((request, response, failure) -> response.setStatus(HttpServletResponse.SC_UNAUTHORIZED))
            )
            .logout(logout -> logout
                .logoutUrl("/api/logout")
                .deleteCookies("JSESSIONID")
                .logoutSuccessHandler((request, response, authentication) -> response.setStatus(HttpServletResponse.SC_NO_CONTENT))
            )
            .exceptionHandling(errors -> errors.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .requestCache(AbstractHttpConfigurer::disable)
            .build();
    }
}
