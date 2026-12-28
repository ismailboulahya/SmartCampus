package ma.ensa.smartcampus;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import ma.ensa.smartcampus.auth.MicrosoftOidcClient.Identity;
import ma.ensa.smartcampus.dto.MicrosoftLogin;
import ma.ensa.smartcampus.entity.*;
import ma.ensa.smartcampus.exception.AccountDecisionException;
import org.springframework.security.authentication.BadCredentialsException;
import ma.ensa.smartcampus.repository.UserRepository;
import ma.ensa.smartcampus.service.AccountCreationService;
import ma.ensa.smartcampus.service.MicrosoftAccountService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.LockedException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

@SpringBootTest(properties = {
        "MICROSOFT_CLIENT_ID=11111111-1111-1111-1111-111111111111",
        "MICROSOFT_TENANT_ID=22222222-2222-2222-2222-222222222222",
        "MICROSOFT_CLIENT_SECRET=test-only", "app.registration.public-url=http://localhost:8083"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MicrosoftLoginIntegrationTest {
    private static final String MAIL = "ms-login@usms.ac.ma";
    private static final String KEY = "22222222-2222-2222-2222-222222222222:33333333-3333-3333-3333-333333333333";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired MicrosoftAccountService accounts;
    @Autowired AccountCreationService creation;
    @Autowired UserRepository users;

    private Utilisateur active(Utilisateur user) {
        user.setEmailVerifiedAt(Instant.now());
        user.setMfaActivatedAt(Instant.now());
        user.setStatus(AccountStatus.ACTIF);
        return users.saveAndFlush(user);
    }

    @Test
    void authorizationUsesTheUniversityTenantAndRejectsUnsolicitedResponses() throws Exception {
        mvc.perform(get("/api/microsoft/status")).andExpect(jsonPath("$.enabled").value(true));
        mvc.perform(get("/login/oauth2/code/microsoft")).andExpect(forwardedUrl("/index.html"));
        mvc.perform(post("/api/microsoft/link")).andExpect(status().isUnauthorized());
        var raw = mvc.perform(post("/api/microsoft/start")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertFalse(raw.contains("test-only"));
        var start = mapper.readValue(raw, MicrosoftLogin.Start.class);
        assertTrue(start.url().startsWith("https://login.microsoftonline.com/22222222-2222-2222-2222-222222222222/oauth2/v2.0/authorize?"));
        var params = UriComponentsBuilder.fromUriString(start.url()).build().getQueryParams();
        assertEquals("S256", params.getFirst("code_challenge_method"));
        assertNotNull(params.getFirst("nonce"));
        assertNotNull(params.getFirst("state"));
        var bad = new MicrosoftLogin.Callback("code", "different-state", start.flow());
        mvc.perform(post("/api/microsoft/finish").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(bad))).andExpect(status().isBadRequest());
    }

    @Test
    void legacyAccountRequiresPasswordAndThenMicrosoftOnly() throws Exception {
        var user = active(creation.teacher(MAIL, "pass-test", "Ali", "Test", "MS-MAT", "GI"));
        var begin = accounts.signIn(new Identity(KEY, MAIL));
        assertEquals(MicrosoftLogin.Step.RECOVER, begin.step());
        assertNull(begin.session());
        assertThrows(BadCredentialsException.class,
                () -> accounts.recover(new MicrosoftLogin.Recovery(begin.proof(), "incorrect")));
        assertNull(user.getMicrosoftIdentity());
        assertEquals(1, user.getFailedLogins());
        var recovery = new MicrosoftLogin.Recovery(begin.proof(), "pass-test");
        assertNotNull(accounts.recover(recovery).session());
        assertEquals(KEY, user.getMicrosoftIdentity());
        assertThrows(AccountDecisionException.class, () -> accounts.recover(recovery));
        mvc.perform(post("/api/login").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(java.util.Map.of("email", MAIL, "password", "pass-test"))))
                .andExpect(status().isUnauthorized());
        var result = accounts.signIn(new Identity(KEY, MAIL)).session();
        assertEquals(UserRole.TEACHER, result.role());
        assertThrows(AccountDecisionException.class, () -> accounts.signIn(new Identity("different", MAIL)));
        user.setLoginLockedUntil(Instant.now().plusSeconds(120));
        assertThrows(LockedException.class, () -> accounts.signIn(new Identity(KEY, MAIL)));
        user.setLoginLockedUntil(null);
        user.setStatus(AccountStatus.BLOQUE);
        users.flush();
        assertThrows(AccountDecisionException.class, () -> accounts.signIn(new Identity(KEY, MAIL)));
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + result.token())).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyExactUniversityDomainsEvenAfterEnrollment() {
        assertEquals(MicrosoftLogin.Step.REGISTER, accounts.signIn(new Identity(KEY, "Ali@USMS.MA")).step());
        assertFalse(users.existsByEmail("ali@usms.ma"));
        var user = active(creation.student(MAIL, "pass-test", "Ali", "Test", "MS-CNE", "GI"));
        user.setMicrosoftIdentity(KEY);
        users.flush();
        for (String address : new String[]{null, "a@gmail.com", "a@sub.usms.ma", "a@usms.ac.ma.example",
                "a@b@usms.ma", "a#EXT#@usms.ma", "autre@usms.ma"}) {
            assertThrows(AccountDecisionException.class, () -> accounts.signIn(new Identity(KEY, address)));
        }
    }

    @Test
    void privilegedAccountsNeverLink() {
        var admin = active(creation.administrator("ms-admin@usms.ac.ma", "pass-test", "Admin", "Test"));
        assertThrows(AccountDecisionException.class, () -> accounts.signIn(new Identity(KEY, admin.getEmail())));
        assertNull(admin.getMicrosoftIdentity());
    }
}
