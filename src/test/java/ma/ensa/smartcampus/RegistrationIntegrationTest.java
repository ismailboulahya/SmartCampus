package ma.ensa.smartcampus;

import static org.hamcrest.Matchers.hasItem;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.eatthepath.otp.TimeBasedOneTimePasswordGenerator;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.crypto.spec.SecretKeySpec;
import ma.ensa.smartcampus.auth.JwtService;
import ma.ensa.smartcampus.auth.MicrosoftOidcClient.Identity;
import ma.ensa.smartcampus.dto.AdministratorRequest;
import ma.ensa.smartcampus.dto.MicrosoftLogin.Step;
import ma.ensa.smartcampus.entity.*;
import ma.ensa.smartcampus.repository.*;
import ma.ensa.smartcampus.service.*;
import org.apache.commons.codec.binary.Base32;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {
        "MICROSOFT_CLIENT_ID=11111111-1111-1111-1111-111111111111",
        "MICROSOFT_TENANT_ID=22222222-2222-2222-2222-222222222222",
        "MICROSOFT_CLIENT_SECRET=test-only"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RegistrationIntegrationTest {
    private static final Instant NOW = Instant.parse("2026-11-23T12:00:00Z");
    private static final String PASSWORD = "MonPass-Test42";
    @Autowired MockMvc mvc;
    @Autowired RegistrationService registrations;
    @Autowired MicrosoftAccountService microsoft;
    private final String key = "22222222-2222-2222-2222-222222222222:" + UUID.randomUUID();

    private void staff() {
        registrations.createTechnician(new AdministratorRequest(email, PASSWORD, "Lina", "Test"));
    }
    @Autowired ObjectMapper json;
    @Autowired InscriptionRepository inscriptions;
    @Autowired UserRepository users;
    @Autowired RegistrationMailService mail;
    @Autowired AccountCreationService accounts;
    @Autowired JwtService jwt;
    @MockBean JavaMailSender smtp;
    @MockBean Clock clock;
    private String email;

    @BeforeEach
    void prepare() {
        email = UUID.randomUUID() + "@usms.ac.ma";
        when(clock.instant()).thenReturn(NOW);
    }

    private Map<String, Object> request(String role) {
        return Map.of("role", role, "email", email, "proof", microsoft.signIn(new Identity(key, email)).proof(),
                "firstName", "Lina", "lastName", "Test",
                role.equals("TEACHER") ? "teacherProfile" : "studentProfile",
                role.equals("TEACHER") ? Map.of("matricule", email, "departement", "Informatique")
                        : Map.of("cne", email, "filiere", "MGSI"));
    }

    private ResultActions send(String route, Object body) throws Exception {
        return mvc.perform(post(route).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body)));
    }

    private Utilisateur candidate() {
        return users.findByEmailAndStatus(email, AccountStatus.EN_ATTENTE).orElseThrow();
    }

    private String sentLink() {
        mail.deliver(candidate().getId());
        var captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(smtp, atLeastOnce()).send(captor.capture());
        SimpleMailMessage message = captor.getValue();
        assertArrayEquals(new String[]{email}, message.getTo());
        var match = Pattern.compile("/inscription\\.html#([A-Za-z0-9_-]{43})").matcher(message.getText());
        assertTrue(match.find());
        return match.group(1);
    }

    private ResultActions confirm(String token, String password) throws Exception {
        return send("/api/inscriptions/email/confirmer", Map.of("token", token, "password", password));
    }

    private JsonNode setup(String token) throws Exception {
        var response = confirm(token, PASSWORD).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsByteArray());
    }

    private String code(JsonNode setup, Instant instant) throws Exception {
        var generator = new TimeBasedOneTimePasswordGenerator();
        var key = new SecretKeySpec(new Base32().decode(setup.get("manualKey").asText()), generator.getAlgorithm());
        return generator.generateOneTimePasswordString(key, instant, Locale.ROOT);
    }

    private ResultActions activate(JsonNode setup, String code) throws Exception {
        return send("/api/inscriptions/mfa/activer", Map.of("setupToken", setup.get("setupToken").asText(), "code", code));
    }

    @Test
    void superAdminCreeEtApprouveLePremierAdministrateur() throws Exception {
        String rootEmail = AccountCreationService.SUPER_ADMIN_EMAIL;
        String rootPassword = "Bootstrap-test-uniquement";
        accounts.bootstrapSuperAdmin(rootPassword);
        accounts.bootstrapSuperAdmin("Deuxieme-secret-test");
        String root = bearer(rootEmail, rootPassword, "SUPERADMIN");
        byte[] body = json.writeValueAsBytes(Map.of("email", email, "password", PASSWORD,
                "firstName", "Lina", "lastName", "Test"));
        String route = "/api/superadmin/administrateurs";
        mvc.perform(post(route).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isUnauthorized());
        mvc.perform(post(route).header("Authorization", root).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("EN_ATTENTE"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(post(route).header("Authorization", root).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
        long adminId = candidate().getId();
        var factor = setup(sentLink());
        activate(factor, code(factor, NOW)).andExpect(status().isOk());
        mvc.perform(patch("/api/admin/users/{id}/statut", adminId).header("Authorization", root)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(Map.of("from","EN_ATTENTE","to","ACTIF"))))
                .andExpect(status().isOk());
        String ordinary = bearer(email, PASSWORD, "ADMIN");
        mvc.perform(post(route).header("Authorization", ordinary).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        var rootId = users.findByEmailAndStatus(rootEmail, AccountStatus.ACTIF).orElseThrow().getId();
        mvc.perform(patch("/api/admin/users/{id}/statut", rootId).header("Authorization", ordinary)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(Map.of("from","ACTIF","to","BLOQUE"))))
                .andExpect(status().isForbidden());
        send("/api/inscriptions", Map.of("role", "SUPERADMIN", "email", email, "proof", "test",
                "firstName", "Lina", "lastName", "Test")).andExpect(status().isBadRequest());
    }

    private String bearer(String address, String password, String role) throws Exception {
        var response = send("/api/login", Map.of("email", address, "password", password))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value(role)).andReturn().getResponse();
        return "Bearer " + json.readTree(response.getContentAsByteArray()).get("token").asText();
    }

    @ParameterizedTest
    @ValueSource(strings = {"STUDENT", "TEACHER"})
    void inscriptionCompleteResteEnAttenteEtDevientVisiblePourAdministration(String role) throws Exception {
        if (role.equals("TEACHER")) email = email.replace("usms.ac.ma", "usms.ma");
        var response = send("/api/inscriptions", request(role)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").doesNotExist()).andReturn().getResponse();
        var initial = json.readTree(response.getContentAsByteArray());
        Utilisateur user = candidate();
        assertNull(user.getEmailVerifiedAt());
        assertNotEquals(PASSWORD, user.getPasswordHash());
        assertEquals(role.equals("TEACHER") ? Enseignant.class : Etudiant.class, user.getClass());
        var admin = accounts.administrator("gestion-" + email, PASSWORD, "Admin", "Test");
        admin.setStatus(AccountStatus.ACTIF);
        users.save(admin);
        String auth = "Bearer " + jwt.generate(admin.getEmail(), UserRole.ADMIN);

        assertEquals(key, user.getMicrosoftIdentity());
        assertNull(inscriptions.findById(user.getId()).orElseThrow().getNextMailAttemptAt());
        var resumed = microsoft.signIn(new Identity(key, email));
        assertEquals(Step.MFA, resumed.step());
        JsonNode setup = json.valueToTree(resumed.setup());
        activate(initial, code(initial, NOW)).andExpect(status().isUnauthorized());
        assertNull(candidate().getMfaActivatedAt());
        mvc.perform(get("/api/admin/inscriptions").header("Authorization", auth))
                .andExpect(jsonPath("$[*].email", org.hamcrest.Matchers.not(hasItem(email))));
        String setupToken = setup.get("setupToken").asText();
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + setupToken)).andExpect(status().isUnauthorized());
        String otp = code(setup, NOW);
        activate(setup, otp).andExpect(status().isOk()).andExpect(jsonPath("$.token").doesNotExist());
        activate(setup, otp).andExpect(status().isUnauthorized());
        assertNotNull(candidate().getMfaActivatedAt());
        assertEquals(Step.PENDING, microsoft.signIn(new Identity(key, email)).step());
        var entry = inscriptions.findById(user.getId()).orElseThrow();
        assertNull(entry.getSetupTokenHash());
        assertNull(entry.getEncryptedMailToken());
        assertNotEquals(entry.getEncryptedTotpSecret(), setup.get("manualKey").asText());
        send("/api/login", Map.of("email", email, "password", PASSWORD)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/inscriptions").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$[*].email", hasItem(email)));
        mvc.perform(get("/api/admin/inscriptions")).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/admin/users/{id}/statut", user.getId()).header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(Map.of("from","EN_ATTENTE","to","ACTIF"))))
                .andExpect(status().isOk());
        var session = microsoft.signIn(new Identity(key, email)).session();
        assertEquals(role, session.role().name());
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + session.token())).andExpect(status().isOk());
        verify(smtp, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void doublonEtConflitDeCneConserventLeDossierInitial() throws Exception {
        var first = request("STUDENT");
        send("/api/inscriptions", first).andExpect(status().isCreated());
        var entry = inscriptions.findById(candidate().getId()).orElseThrow();
        send("/api/inscriptions", first).andExpect(status().isConflict());
        var duplicate = new java.util.HashMap<>(first);
        duplicate.put("email", "autre-" + email);
        send("/api/inscriptions", duplicate).andExpect(status().isBadRequest());
        duplicate.put("proof", microsoft.signIn(new Identity(key.substring(0, 37) + UUID.randomUUID(), "autre-" + email)).proof());
        send("/api/inscriptions", duplicate).andExpect(status().isConflict());
        assertFalse(users.existsByEmail("autre-" + email));
        assertEquals(entry.getSetupTokenHash(), inscriptions.findById(candidate().getId()).orElseThrow().getSetupTokenHash());
    }

    @Test
    void refuseAdministrateurDomaineExterneEtProfilIncoherent() throws Exception {
        send("/api/inscriptions", request("ADMIN")).andExpect(status().isBadRequest());
        var invalid = new java.util.HashMap<>(request("STUDENT"));
        invalid.put("teacherProfile", Map.of("matricule", "mat", "departement", "dept"));
        send("/api/inscriptions", invalid).andExpect(status().isBadRequest());
        invalid.remove("teacherProfile");
        invalid.put("email", "inconnu@example.com");
        send("/api/inscriptions", invalid).andExpect(status().isBadRequest());
        invalid.put("email", email);
        var proof = invalid.remove("proof");
        send("/api/inscriptions", invalid).andExpect(status().isBadRequest());
        invalid.put("proof", "abc");
        send("/api/inscriptions", invalid).andExpect(status().isBadRequest());
        invalid.put("proof", proof);
        when(clock.instant()).thenReturn(NOW.plusSeconds(601));
        send("/api/inscriptions", invalid).andExpect(status().isBadRequest());
        assertFalse(users.existsByEmail(email));
    }

    @Test
    void expirationRenvoiEtRepriseRemplacentLesAnciennesPreuves() throws Exception {
        staff();
        String old = sentLink();
        confirm(old, "incorrect").andExpect(status().isUnauthorized());
        when(clock.instant()).thenReturn(NOW.plusSeconds(1800));
        confirm(old, PASSWORD).andExpect(status().isUnauthorized());
        String resend = "/api/inscriptions/email/renvoyer";
        send(resend, Map.of("email", email, "password", PASSWORD)).andExpect(status().isAccepted());
        String fresh = sentLink();
        confirm(old, PASSWORD).andExpect(status().isUnauthorized());
        JsonNode first = setup(fresh);
        when(clock.instant()).thenReturn(NOW.plusSeconds(2400));
        activate(first, code(first, NOW.plusSeconds(2400))).andExpect(status().isUnauthorized());
        send(resend, Map.of("email", email, "password", PASSWORD)).andExpect(status().isAccepted());
        JsonNode second = setup(sentLink());
        assertNotEquals(first.get("manualKey"), second.get("manualKey"));
        activate(second, code(second, NOW.plusSeconds(2400))).andExpect(status().isOk());
    }

    @Test
    void lesEssaisMfaSontLimitesEtLaSuspensionExpire() throws Exception {
        staff();
        JsonNode setup = setup(sentLink());
        String invalid = "000000";
        var near = java.util.List.of(code(setup, NOW.minusSeconds(30)), code(setup, NOW), code(setup, NOW.plusSeconds(30)));
        for (int n = 1; near.contains(invalid); n++) {
            invalid = String.format(Locale.ROOT, "%06d", n);
        }
        for (int n = 0; n < 5; n++) activate(setup, invalid).andExpect(status().isUnauthorized());
        activate(setup, code(setup, NOW)).andExpect(status().isTooManyRequests());
        assertNull(candidate().getMfaActivatedAt());
        when(clock.instant()).thenReturn(NOW.plusSeconds(901));
        send("/api/inscriptions/email/renvoyer", Map.of("email", email, "password", PASSWORD)).andExpect(status().isAccepted());
        var recovered = setup(sentLink());
        activate(recovered, code(recovered, NOW.plusSeconds(901))).andExpect(status().isOk());
    }

    @Test
    void deuxActivationsSimultaneesNeConsommentLeJetonQuUneFois() throws Exception {
        staff();
        var setup = setup(sentLink());
        String otp = code(setup, NOW);
        var start = new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.Callable<Integer> submit = () -> {
            start.await();
            return activate(setup, otp).andReturn().getResponse().getStatus();
        };
        var workers = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            var first = workers.submit(submit);
            var second = workers.submit(submit);
            start.countDown();
            var statuses = java.util.stream.Stream.of(first.get(10, java.util.concurrent.TimeUnit.SECONDS),
                    second.get(10, java.util.concurrent.TimeUnit.SECONDS)).sorted().toList();
            assertEquals(java.util.List.of(200, 401), statuses);
        } finally {
            workers.shutdownNow();
        }
    }

    @Test
    void panneSmtpReprendSansCreerUnAutreCompteOuLien() throws Exception {
        staff();
        long id = candidate().getId();
        String digest = inscriptions.findById(id).orElseThrow().getEmailTokenHash();
        doThrow(new MailSendException("SMTP indisponible")).doNothing().when(smtp).send(any(SimpleMailMessage.class));
        mail.deliver(id);
        var waiting = inscriptions.findById(id).orElseThrow();
        assertEquals(NOW.plusSeconds(60), waiting.getNextMailAttemptAt());
        assertEquals(digest, waiting.getEmailTokenHash());
        when(clock.instant()).thenReturn(NOW.plusSeconds(61));
        setup(sentLink());
        assertNull(inscriptions.findById(id).orElseThrow().getNextMailAttemptAt());
    }
}
