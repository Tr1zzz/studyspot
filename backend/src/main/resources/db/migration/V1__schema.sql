CREATE TABLE accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email varchar(254) NOT NULL UNIQUE,
    display_name varchar(60) NOT NULL,
    password_hash varchar(100) NOT NULL,
    role varchar(12) NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('MEMBER', 'ADMIN')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (email = lower(email)),
    CHECK (length(btrim(display_name)) BETWEEN 2 AND 60)
);

CREATE TABLE places (
    id varchar(64) PRIMARY KEY,
    name varchar(100) NOT NULL,
    category varchar(12) NOT NULL CHECK (category IN ('library', 'cafe', 'cowork')),
    district varchar(60) NOT NULL,
    address varchar(140) NOT NULL,
    description varchar(500) NOT NULL,
    access_type varchar(12) NOT NULL CHECK (access_type IN ('free', 'purchase', 'paid')),
    access_note varchar(160) NOT NULL,
    source_url varchar(500) NOT NULL,
    amenities text[] NOT NULL DEFAULT '{}',
    status varchar(12) NOT NULL CHECK (status IN ('pending', 'published', 'rejected')),
    submitted_by bigint REFERENCES accounts(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (amenities <@ ARRAY['wifi', 'quiet', 'outlets', 'coffee', 'group']::text[]),
    CHECK (status = 'published' OR submitted_by IS NOT NULL)
);

CREATE UNIQUE INDEX places_active_name_address
    ON places (lower(name), lower(address)) WHERE status IN ('pending', 'published');
CREATE INDEX places_by_status ON places (status, created_at, id);
CREATE INDEX places_by_author ON places (submitted_by, created_at DESC);

CREATE TABLE saved_places (
    account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    place_id varchar(64) NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, place_id)
);

CREATE INDEX saved_places_by_place ON saved_places (place_id);

CREATE TABLE reviews (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    place_id varchar(64) NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body varchar(700) NOT NULL CHECK (length(btrim(body)) BETWEEN 10 AND 700),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, place_id)
);

CREATE INDEX reviews_by_place ON reviews (place_id, updated_at DESC, id DESC);
