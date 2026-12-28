package ma.ensa.smartcampus.auth;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import ma.ensa.smartcampus.dto.MicrosoftLogin;
import ma.ensa.smartcampus.service.EnrollmentSecrets;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.web.util.UriComponentsBuilder;

class MicrosoftOidcClientTest {
    private static final String TENANT = "11111111-1111-1111-1111-111111111111";
    private static final String OID = "22222222-2222-2222-2222-222222222222";
    private static final String ISSUER = "https://login.microsoftonline.com/" + TENANT + "/v2.0";
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void exchangeOnAnotherReplicaValidatesSignedIdTokenAndNonce() throws Exception {
        var key = new RSAKeyGenerator(2048).keyID("test").generate();
        var response = new AtomicReference<String>();
        var sent = new AtomicReference<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        server.createContext("/keys", e -> reply(e, Map.of("keys", java.util.List.of(key.toPublicJWK().toJSONObject()))));
        server.createContext("/token", e -> {
            sent.set(new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            reply(e, Map.of("access_token", "local-test", "token_type", "Bearer",
                    "id_token", response.get(), "expires_in", 300));
        });
        server.start();
        try {
            var client = ClientRegistration.withRegistrationId("microsoft").clientId("test-client")
                    .clientSecret("local-test").clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_POST)
                    .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                    .scope("openid", "profile", "email").redirectUri("http://localhost:8083/login/oauth2/code/microsoft")
                    .authorizationUri(base + "/authorize").tokenUri(base + "/token")
                    .issuerUri(ISSUER).jwkSetUri(base + "/keys").build();
            var secrets = new EnrollmentSecrets(java.util.Base64.getEncoder().encodeToString(new byte[32]));
            var first = new MicrosoftOidcClient(client, secrets, Clock.systemUTC(), json);
            var second = new MicrosoftOidcClient(client, secrets, Clock.systemUTC(), json);
            var start = first.start(new MockHttpServletRequest());
            var params = UriComponentsBuilder.fromUriString(start.url()).build().getQueryParams();
            String state = URLDecoder.decode(params.getFirst("state"), StandardCharsets.UTF_8);
            var callback = new MicrosoftLogin.Callback("test-code", state, start.flow());
            for (String scenario : new String[]{"wrongNonce", "guest", "member"}) {
                String nonce = "wrongNonce".equals(scenario) ? "wrong" : params.getFirst("nonce");
                var token = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("test").build(),
                        new JWTClaimsSet.Builder().issuer(ISSUER).subject("test").audience("test-client")
                                .issueTime(new Date()).expirationTime(Date.from(Instant.now().plusSeconds(300)))
                                .claim("tid", TENANT).claim("oid", OID).claim("preferred_username", "test@usms.ac.ma")
                                .claim("idp", "guest".equals(scenario) ? "live.com" : ISSUER)
                                .claim("nonce", nonce).build());
                token.sign(new RSASSASigner(key));
                response.set(token.serialize());
                if (!"member".equals(scenario)) {
                    assertThrows(BadCredentialsException.class, () -> second.finish(callback));
                } else {
                    var identity = second.finish(callback);
                    assertEquals(TENANT + ":" + OID, identity.key());
                    assertEquals("test@usms.ac.ma", identity.address());
                    assertTrue(sent.get().contains("code_verifier="));
                    assertTrue(sent.get().contains("client_secret=local-test"));
                }
            }
        } finally {
            server.stop(0);
        }
    }

    private void reply(HttpExchange exchange, Object body) throws IOException {
        byte[] bytes = json.writeValueAsBytes(body);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, bytes.length);
        try (var out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
