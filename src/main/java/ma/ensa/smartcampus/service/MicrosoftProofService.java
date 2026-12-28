package ma.ensa.smartcampus.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import ma.ensa.smartcampus.auth.MicrosoftOidcClient.Identity;
import ma.ensa.smartcampus.dto.MicrosoftLogin.Step;
import ma.ensa.smartcampus.exception.RequeteInvalideException;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MicrosoftProofService {
    private final EnrollmentSecrets secrets;
    private final Clock clock;
    private final ObjectMapper json;
    private final Optional<ClientRegistration> client;

    private record Proof(Identity identity, long expires) {}

    private String context(Step purpose) {
        var app = client.orElseThrow(this::invalid);
        return "microsoft:" + purpose + ":" + app.getProviderDetails().getIssuerUri() + ":" + app.getClientId();
    }

    String issue(Identity identity, Step purpose) {
        var proof = new Proof(identity, clock.instant().plusSeconds(600).getEpochSecond());
        try {
            return secrets.encrypt(json.writeValueAsString(proof), context(purpose));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Création de la preuve impossible.", ex);
        }
    }

    Identity verify(String value, Step purpose) {
        Proof proof;
        try {
            proof = json.readValue(secrets.decrypt(value, context(purpose)), Proof.class);
        } catch (JsonProcessingException | IllegalArgumentException | IllegalStateException | IndexOutOfBoundsException ex) {
            throw invalid();
        }
        if (proof.expires() <= clock.instant().getEpochSecond()) throw invalid();
        return proof.identity();
    }

    private RequeteInvalideException invalid() {
        return new RequeteInvalideException("Preuve invalide ou expirée. Reconnectez-vous avec Microsoft.");
    }
}
