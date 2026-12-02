package pl.studyspot.catalog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

record PlaceSuggestion(
    @NotBlank(message = "Podaj nazwę miejsca.")
    @Size(max = 100, message = "Nazwa może mieć najwyżej 100 znaków.")
    String name,

    @NotBlank(message = "Wybierz rodzaj miejsca.")
    @Pattern(regexp = "library|cafe|cowork", message = "Wybierz rodzaj miejsca z listy.")
    String category,

    @NotBlank(message = "Podaj dzielnicę lub osiedle.")
    @Size(max = 60, message = "Dzielnica może mieć najwyżej 60 znaków.")
    String district,

    @NotBlank(message = "Podaj adres w Krakowie.")
    @Size(max = 140, message = "Adres może mieć najwyżej 140 znaków.")
    String address,

    @NotBlank(message = "Opisz miejsce.")
    @Size(min = 20, max = 500, message = "Wpisz od 20 do 500 znaków.")
    String description,

    @NotBlank(message = "Wybierz rodzaj dostępu.")
    @Pattern(regexp = "free|purchase|paid", message = "Wybierz rodzaj dostępu z listy.")
    String accessType,

    @NotBlank(message = "Opisz warunki wejścia.")
    @Size(max = 160, message = "Opis dostępu może mieć najwyżej 160 znaków.")
    String accessNote,

    @NotBlank(message = "Podaj link do źródła.")
    @Size(max = 500, message = "Link może mieć najwyżej 500 znaków.")
    String sourceUrl,

    @NotNull(message = "Podaj listę udogodnień.")
    @Size(max = 5, message = "Wybierz najwyżej 5 udogodnień.")
    List<@NotNull @Pattern(regexp = "wifi|quiet|outlets|coffee|group") String> amenities
) {}
