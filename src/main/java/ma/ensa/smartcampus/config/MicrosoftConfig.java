package ma.ensa.smartcampus.config;

import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;

@Configuration
@ConditionalOnProperty(name = {"MICROSOFT_CLIENT_ID", "MICROSOFT_TENANT_ID", "MICROSOFT_CLIENT_SECRET"})
public class MicrosoftConfig {

    @Bean
    ClientRegistration microsoftRegistration(@Value("${MICROSOFT_CLIENT_ID}") UUID clientId,
            @Value("${MICROSOFT_TENANT_ID}") UUID tenantId, @Value("${MICROSOFT_CLIENT_SECRET}") String secret,
            @Value("${app.registration.public-url}") String publicUrl) {
        String authority = "https://login.microsoftonline.com/" + tenantId;
        return ClientRegistration.withRegistrationId("microsoft")
                .clientId(clientId.toString()).clientSecret(secret)
                .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_POST)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .scope("openid", "profile", "email")
                .redirectUri(publicUrl.replaceAll("/+$", "") + "/login/oauth2/code/microsoft")
                .authorizationUri(authority + "/oauth2/v2.0/authorize")
                .tokenUri(authority + "/oauth2/v2.0/token")
                .issuerUri(authority + "/v2.0")
                .jwkSetUri(authority + "/discovery/v2.0/keys")
                .build();
    }
}
