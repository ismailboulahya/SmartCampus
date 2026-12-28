package ma.ensa.smartcampus.service;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import java.nio.charset.StandardCharsets;
import org.hibernate.exception.ConstraintViolationException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import ma.ensa.smartcampus.dto.*;
import ma.ensa.smartcampus.entity.*;
import ma.ensa.smartcampus.exception.*;
import ma.ensa.smartcampus.repository.InscriptionRepository;
import ma.ensa.smartcampus.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriUtils;

@Service
@RequiredArgsConstructor
public class RegistrationService {
    private static final Duration LINK_LIFETIME = Duration.ofMinutes(30);
    private static final Duration SETUP_LIFETIME = Duration.ofMinutes(10);
    private static final Duration LOCKOUT = Duration.ofMinutes(15);
    private final AccountCreationService accounts;
    private final MicrosoftProofService proofs;
    private final UserRepository users;
    private final InscriptionRepository inscriptions;
    private final EnrollmentSecrets secrets;
    private final PasswordEncoder passwords;
    private final Clock clock;

    @Transactional
    public MfaSetup register(RegistrationRequest request) {
        String email = institutionalEmail(request.email());
        var identity = proofs.verify(request.proof(), MicrosoftLogin.Step.REGISTER);
        if (!email.equals(identity.address())) throw new InvalidRegistrationException("Adresse Microsoft incorrecte.");
        // Le schéma exige un hachage. Aucun mot de passe local n’est communiqué ni utilisable.
        String unusedPassword = secrets.token();
        Utilisateur user = switch (request.role()) {
            case STUDENT -> {
                var p = request.studentProfile();
                if (p == null || request.teacherProfile() != null) {
                    throw new InvalidRegistrationException("Le profil étudiant exige le CNE et la filière.");
                }
                yield accounts.student(email, unusedPassword, request.firstName(), request.lastName(), p.cne(), p.filiere());
            }
            case TEACHER -> {
                var p = request.teacherProfile();
                if (p == null || request.studentProfile() != null) {
                    throw new InvalidRegistrationException("Le profil enseignant exige le matricule et le département.");
                }
                yield accounts.teacher(email, unusedPassword, request.firstName(), request.lastName(), p.matricule(), p.departement());
            }
        };
        user.setMicrosoftIdentity(identity.key());
        try {
            var entry = newEnrollment(user);
            inscriptions.saveAndFlush(entry);
            return createSetup(entry, clock.instant());
        } catch (DuplicateRegistrationException duplicate) {
            throw new ConflitException("Ce compte ou cet identifiant universitaire existe déjà.");
        }
    }

    @Transactional
    public AccountSummary createAdministrator(AdministratorRequest request) {
        return createStaff(request, UserRole.ADMIN);
    }

    /** SC-50 : un administrateur crée un technicien, selon le même parcours qu'un administrateur. */
    @Transactional
    public AccountSummary createTechnician(AdministratorRequest request) {
        return createStaff(request, UserRole.TECHNICIAN);
    }

    /** Compte du personnel : lien de vérification par e-mail, second facteur, puis approbation. */
    private AccountSummary createStaff(AdministratorRequest request, UserRole role) {
        String email = institutionalEmail(request.email());
        validatePasswordLength(request.password());
        if (users.existsByEmail(email)) throw new ConflitException("Cette adresse est déjà utilisée.");
        Utilisateur account = role == UserRole.TECHNICIAN
                ? accounts.technician(email, request.password(), request.firstName(), request.lastName())
                : accounts.administrator(email, request.password(), request.firstName(), request.lastName());
        try {
            var entry = newEnrollment(account);
            issueEmailLink(entry, clock.instant());
            inscriptions.save(entry);
        } catch (DuplicateRegistrationException duplicate) {
            throw new ConflitException("Cette adresse est déjà utilisée.");
        }
        return new AccountSummary(account.getId(), account.getEmail(), role, account.getStatus());
    }

    private Inscription newEnrollment(Utilisateur user) {
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            if (ex.getCause() instanceof ConstraintViolationException violation && "23505".equals(violation.getSQLState())) {
                throw new DuplicateRegistrationException();
            }
            throw ex;
        }
        var entry = new Inscription();
        entry.setUser(user);
        return entry;
    }

    MfaSetup resumeMicrosoft(Utilisateur user) {
        var entry = inscriptions.lockByUserId(user.getId()).orElseThrow(this::invalidProof);
        Instant now = clock.instant();
        if (blocked(entry, now)) throw new LoginLimitExceededException();
        entry.setEmailTokenHash(null);
        entry.setEmailExpiresAt(null);
        entry.setEncryptedMailToken(null);
        entry.setNextMailAttemptAt(null);
        return createSetup(entry, now);
    }

    @Transactional
    public void resend(LoginRequest request) {
        String email = institutionalEmail(request.email());
        validatePasswordLength(request.password());
        inscriptions.lockByEmail(email)
                .ifPresent(entry -> {
                    Instant now = clock.instant();
                    if (entry.getUser().getMicrosoftIdentity() != null || entry.getUser().getStatus() != AccountStatus.EN_ATTENTE
                            || entry.getUser().getMfaActivatedAt() != null || blocked(entry, now)
                            || now.isBefore(entry.getLastLinkIssuedAt().plusSeconds(60))) {
                        return;
                    }
                    if (passwords.matches(request.password(), entry.getUser().getPasswordHash())) {
                        issueEmailLink(entry, now);
                    } else {
                        failedProof(entry, now);
                    }
                });
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public MfaSetup confirmEmail(EmailConfirmation request) {
        var entry = inscriptions.findByEmailTokenHash(secrets.hash(request.token())).orElseThrow(this::invalidProof);
        Instant now = clock.instant();
        requirePending(entry, entry.getEmailExpiresAt(), now);
        validatePasswordLength(request.password());
        if (!passwords.matches(request.password(), entry.getUser().getPasswordHash())) {
            failedProof(entry, now);
            throw invalidProof();
        }

        entry.setEmailTokenHash(null);
        entry.setEmailExpiresAt(null);
        entry.setEncryptedMailToken(null);
        entry.setNextMailAttemptAt(null);
        if (entry.getUser().getEmailVerifiedAt() == null) {
            entry.getUser().setEmailVerifiedAt(now);
        }
        entry.setFailedProofs(0);
        entry.setBlockedUntil(null);
        return createSetup(entry, now);
    }

    private MfaSetup createSetup(Inscription entry, Instant now) {
        String setupToken = secrets.token();
        String manualKey = secrets.newTotpKey();
        entry.setSetupTokenHash(secrets.hash(setupToken));
        entry.setSetupExpiresAt(now.plus(SETUP_LIFETIME));
        entry.setEncryptedTotpSecret(secrets.encrypt(manualKey, "totp:" + entry.getUserId()));
        String label = UriUtils.encodePathSegment(entry.getUser().getEmail(), StandardCharsets.UTF_8);
        String uri = "otpauth://totp/SmartCampus:" + label + "?secret=" + manualKey
                + "&issuer=SmartCampus&algorithm=SHA1&digits=6&period=30";
        return new MfaSetup(setupToken, manualKey, uri, entry.getSetupExpiresAt());
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public void activate(MfaActivation request) {
        var entry = inscriptions.findBySetupTokenHash(secrets.hash(request.setupToken())).orElseThrow(this::invalidProof);
        Instant now = clock.instant();
        requirePending(entry, entry.getSetupExpiresAt(), now);
        if (!AccountService.identityVerified(entry.getUser())) {
            throw invalidProof();
        }
        String key = secrets.decrypt(entry.getEncryptedTotpSecret(), "totp:" + entry.getUserId());
        if (!secrets.matches(key, request.code(), now)) {
            failedProof(entry, now);
            throw invalidProof();
        }
        entry.getUser().setMfaActivatedAt(now);
        entry.setSetupTokenHash(null);
        entry.setSetupExpiresAt(null);
        entry.setEmailTokenHash(null);
        entry.setEmailExpiresAt(null);
        entry.setEncryptedMailToken(null);
        entry.setNextMailAttemptAt(null);
        entry.setFailedProofs(0);
        entry.setBlockedUntil(null);
    }

    private void issueEmailLink(Inscription entry, Instant now) {
        String token = secrets.token();
        entry.setEmailTokenHash(secrets.hash(token));
        entry.setEmailExpiresAt(now.plus(LINK_LIFETIME));
        entry.setEncryptedMailToken(secrets.encrypt(token, "mail:" + entry.getUser().getId()));
        entry.setNextMailAttemptAt(now);
        entry.setLastLinkIssuedAt(now);
    }

    private void requirePending(Inscription entry, Instant expiresAt, Instant now) {
        if (entry.getUser().getStatus() != AccountStatus.EN_ATTENTE || entry.getUser().getMfaActivatedAt() != null
                || expiresAt == null || !now.isBefore(expiresAt)) {
            throw invalidProof();
        }
        if (blocked(entry, now)) {
            throw new LoginLimitExceededException();
        }
    }

    private boolean blocked(Inscription entry, Instant now) {
        return entry.getBlockedUntil() != null && now.isBefore(entry.getBlockedUntil());
    }

    private void failedProof(Inscription entry, Instant now) {
        entry.setFailedProofs(entry.getFailedProofs() + 1);
        if (entry.getFailedProofs() >= 5) {
            entry.setBlockedUntil(now.plus(LOCKOUT));
            entry.setFailedProofs(0);
        }
    }

    private BadCredentialsException invalidProof() {
        return new BadCredentialsException("Vérification invalide.");
    }

    private String institutionalEmail(String raw) {
        String email = AccountService.normalizeEmail(raw);
        if (AccountCreationService.SUPER_ADMIN_EMAIL.equals(email)) {
            throw new InvalidRegistrationException("Cette adresse est réservée.");
        }
        try {
            var address = new InternetAddress(email, true);
            address.validate();
            if (email.equals(address.getAddress()) && AccountService.universityAddress(email)) {
                return email;
            }
        } catch (AddressException ignored) {
            // The same validation message is used for malformed and non-institutional addresses.
        }
        throw new InvalidRegistrationException("Une adresse institutionnelle @usms.ma ou @usms.ac.ma est requise.");
    }

    private void validatePasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new InvalidRegistrationException("Le mot de passe dépasse 72 octets UTF-8.");
        }
    }
}
