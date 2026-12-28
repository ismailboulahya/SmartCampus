-- L'identité Entra (tid:oid) est facultative et ne peut être liée qu'à un seul compte.
ALTER TABLE users ADD COLUMN microsoft_identity VARCHAR(73);
ALTER TABLE users ADD CONSTRAINT uk_users_microsoft_identity UNIQUE (microsoft_identity);
ALTER TABLE users ADD CONSTRAINT ck_microsoft_academic CHECK (
    microsoft_identity IS NULL OR role IN ('STUDENT', 'TEACHER')
);
