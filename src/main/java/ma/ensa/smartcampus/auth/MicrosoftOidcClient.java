package ma.ensa.smartcampus.auth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import ma.ensa.smartcampus.dto.MicrosoftLogin;
import ma.ensa.smartcampus.exception.RequeteInvalideException;
import ma.ensa.smartcampus.service.EnrollmentSecrets;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.client.authentication.OAuth2LoginAuthenticationToken;
import org.springframework.security.oauth2.client.endpoint.DefaultAuthorizationCodeTokenResponseClient;
import org.springframework.security.oauth2.client.oidc.authentication.OidcAuthorizationCodeAuthenticationProvider;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.core.OAuth2AuthorizationException;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationExchange;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationResponse;
import org.springframework.security.oauth2.core.endpoint.PkceParameterNames;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;

@Component
@ConditionalOnProperty(name = {"MICROSOFT_CLIENT_ID", "MICROSOFT_TENANT_ID", "MICROSOFT_CLIENT_SECRET"})
public class MicrosoftOidcClient {
    private final ClientRegistration client;
    private final EnrollmentSecrets secrets;
    private final Clock clock;
    private final ObjectMapper json;
    private final DefaultOAuth2AuthorizationRequestResolver resolver;
    private final OidcAuthorizationCodeAuthenticationProvider provider =
            new OidcAuthorizationCodeAuthenticationProvider(new DefaultAuthorizationCodeTokenResponseClient(),
                    new OidcUserService());

    // Enveloppe chiffrée limitée à l’onglet initiateur, utilisable par chacun des réplicas.
    private record Flow(String state, String nonce, String verifier, long expires) {}
    public record Identity(String key, String address) {}

    public MicrosoftOidcClient(ClientRegistration client, EnrollmentSecrets secrets, Clock clock, ObjectMapper json) {
        this.client = client;
        this.secrets = secrets;
        this.clock = clock;
        this.json = json;
        resolver = new DefaultOAuth2AuthorizationRequestResolver(
                new InMemoryClientRegistrationRepository(client), "/oauth2/authorization");
        resolver.setAuthorizationRequestCustomizer(OAuth2AuthorizationRequestCustomizers.withPkce()
                .andThen(builder -> builder.additionalParameters(p -> p.put("prompt", "select_account"))));
    }

    private String context() {
        return "oidc:" + client.getProviderDetails().getIssuerUri() + ":" + client.getClientId()
                + ":" + client.getRedirectUri();
    }

    public MicrosoftLogin.Start start(HttpServletRequest request) {
        var auth = resolver.resolve(request, client.getRegistrationId());
        var flow = new Flow(auth.getState(), Objects.requireNonNull(auth.getAttribute("nonce")),
                Objects.requireNonNull(auth.getAttribute(PkceParameterNames.CODE_VERIFIER)),
                clock.instant().plusSeconds(600).getEpochSecond());
        try {
            return new MicrosoftLogin.Start(auth.getAuthorizationRequestUri(),
                    secrets.encrypt(json.writeValueAsString(flow), context()));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Initialisation Microsoft impossible.", ex);
        }
    }

    public Identity finish(MicrosoftLogin.Callback callback) {
        Flow flow;
        try {
            flow = json.readValue(secrets.decrypt(callback.flow(), context()), Flow.class);
        } catch (JsonProcessingException | IllegalArgumentException | IllegalStateException | IndexOutOfBoundsException ex) {
            throw invalid();
        }
        if (flow.expires() <= clock.instant().getEpochSecond() || !flow.state().equals(callback.state())) {
            throw invalid();
        }
        var auth = OAuth2AuthorizationRequest.authorizationCode()
                .clientId(client.getClientId()).authorizationUri(client.getProviderDetails().getAuthorizationUri())
                .redirectUri(client.getRedirectUri()).scopes(client.getScopes()).state(flow.state())
                .attributes(Map.of("nonce", flow.nonce(), PkceParameterNames.CODE_VERIFIER, flow.verifier())).build();
        var response = OAuth2AuthorizationResponse.success(callback.code()).state(callback.state())
                .redirectUri(client.getRedirectUri()).build();
        try {
            var exchange = new OAuth2AuthorizationExchange(auth, response);
            // Spring valide la signature, l’émetteur, l’audience, l’expiration et le nonce.
            var result = provider.authenticate(new OAuth2LoginAuthenticationToken(client, exchange));
            var token = ((OidcUser) result.getPrincipal()).getIdToken();
            String tenant = token.getClaimAsString("tid");
            String oid = token.getClaimAsString("oid");
            if (tenant == null || oid == null || !client.getProviderDetails().getIssuerUri()
                    .equals("https://login.microsoftonline.com/" + tenant + "/v2.0")) {
                throw invalid();
            }
            String idp = token.getClaimAsString("idp");
            if (idp != null && !idp.equals(client.getProviderDetails().getIssuerUri())
                    && !idp.equals("https://sts.windows.net/" + tenant + "/")) {
                throw new BadCredentialsException("Les comptes invités ne sont pas acceptés.");
            }
            String key = UUID.fromString(tenant) + ":" + UUID.fromString(oid);
            // L’identifiant de connexion universitaire prime sur les alias de contact.
            return new Identity(key, token.getPreferredUsername());
        } catch (AuthenticationException | OAuth2AuthorizationException | RestClientException | IllegalArgumentException ex) {
            throw new BadCredentialsException("Connexion Microsoft refusée.");
        }
    }

    private RequeteInvalideException invalid() {
        return new RequeteInvalideException("La demande Microsoft est invalide ou a expiré. Recommencez la connexion.");
    }
}
