package pl.studyspot.catalog;

import java.util.List;

public record Place(
    String id,
    String name,
    String category,
    String district,
    String address,
    String description,
    String accessType,
    String accessNote,
    String sourceUrl,
    List<String> amenities
) {}
