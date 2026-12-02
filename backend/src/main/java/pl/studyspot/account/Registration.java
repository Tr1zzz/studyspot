package pl.studyspot.account;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record Registration(
    @NotBlank(message = "Podaj nazwę wyświetlaną.")
    @Size(max = 60, message = "Nazwa może mieć najwyżej 60 znaków.")
    String displayName,

    @NotBlank(message = "Podaj adres e-mail.")
    @Email(message = "Podaj poprawny adres e-mail.")
    @Size(max = 254, message = "Adres e-mail jest za długi.")
    String email,

    @NotBlank(message = "Podaj hasło.")
    @Size(min = 10, max = 72, message = "Hasło musi mieć od 10 do 72 znaków.")
    String password
) {}
