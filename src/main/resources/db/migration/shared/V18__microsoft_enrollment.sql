-- La vérification de l’identité Entra ne prouve pas la livraison d’un courriel.
ALTER TABLE users DROP CONSTRAINT ck_users_mfa_verified;
ALTER TABLE users ADD CONSTRAINT ck_users_mfa_verified CHECK (
    mfa_activated_at IS NULL OR email_verified_at IS NOT NULL OR microsoft_identity IS NOT NULL
);
ALTER TABLE inscriptions ALTER COLUMN last_link_issued_at DROP NOT NULL;
