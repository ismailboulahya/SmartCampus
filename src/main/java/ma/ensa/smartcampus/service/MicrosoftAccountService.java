package ma.ensa.smartcampus.service;

import java.time.Clock;
import lombok.RequiredArgsConstructor;
import ma.ensa.smartcampus.auth.JwtService;
import ma.ensa.smartcampus.auth.MicrosoftOidcClient.Identity;
import ma.ensa.smartcampus.dto.LoginResponse;
import ma.ensa.smartcampus.entity.AccountStatus;
import ma.ensa.smartcampus.entity.Enseignant;
import ma.ensa.smartcampus.entity.Etudiant;
import ma.ensa.smartcampus.entity.Utilisateur;
import ma.ensa.smartcampus.exception.AccountDecisionException;
import ma.ensa.smartcampus.dto.MicrosoftLogin.*;
import org.springframework.security.authentication.BadCredentialsException;
import ma.ensa.smartcampus.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.LockedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class MicrosoftAccountService {
    private final UserRepository users;
    private final JwtService jwt;
    private final Clock clock;

    private final MicrosoftProofService proofs;
    private final RegistrationService registrations;
    private final LoginService login;

    @Transactional
    public Result signIn(Identity identity) {
        String email = identity.address() == null ? null : AccountService.normalizeEmail(identity.address());
        if (!AccountService.universityAddress(email)) {
            throw new AccountDecisionException(HttpStatus.FORBIDDEN,
                    "Utilisez votre compte Microsoft universitaire @usms.ma ou @usms.ac.ma.");
        }
        var linked = users.findByMicrosoftIdentity(identity.key());
        if (linked.isPresent()) {
            Utilisateur user = linked.get();
            if (!user.getEmail().equals(email)) throw denied();
            return next(user);
        }

        // Un ancien compte local exige sa propre preuve, même si les adresses correspondent.
        var existing = users.lockByEmail(email);
        existing.ifPresent(this::requireRecoverable);
        Step step = existing.isPresent() ? Step.RECOVER : Step.REGISTER;
        return new Result(step, email, proofs.issue(new Identity(identity.key(), email), step), null, null);
    }

    @Transactional(noRollbackFor = { BadCredentialsException.class, LockedException.class })
    public Result recover(Recovery request) {
        Identity identity = proofs.verify(request.proof(), Step.RECOVER);
        var user = users.lockByEmail(identity.address()).orElseThrow(this::denied);
        requireRecoverable(user);
        login.verifyPassword(user, request.password());
        user.setMicrosoftIdentity(identity.key());
        return next(user);
    }

    private void requireRecoverable(Utilisateur user) {
        if (user.getMicrosoftIdentity() != null) throw denied();
        checkAccount(user);
    }

    private void checkAccount(Utilisateur user) {
        if (!(user instanceof Etudiant || user instanceof Enseignant)
                || (user.getStatus() != AccountStatus.ACTIF && user.getStatus() != AccountStatus.EN_ATTENTE)) {
            throw denied();
        }
        if (user.getLoginLockedUntil() != null && user.getLoginLockedUntil().isAfter(clock.instant())) {
            throw new LockedException("Compte verrouillé.");
        }
    }

    private Result next(Utilisateur user) {
        checkAccount(user);
        if (user.getStatus() == AccountStatus.EN_ATTENTE) {
            if (user.getMfaActivatedAt() == null) {
                return new Result(Step.MFA, user.getEmail(), null, registrations.resumeMicrosoft(user), null);
            }
            return new Result(Step.PENDING, user.getEmail(), null, null, null);
        }
        if (user.getMfaActivatedAt() == null) throw denied();
        var role = AccountService.roleOf(user.getClass());
        var session = new LoginResponse(true, jwt.generate(user.getEmail(), role), role);
        return new Result(Step.AUTHENTICATED, user.getEmail(), null, null, session);
    }

    private AccountDecisionException denied() {
        return new AccountDecisionException(HttpStatus.FORBIDDEN,
                "Ce compte ne peut pas se connecter avec Microsoft. Contactez l’administration.");
    }
}
