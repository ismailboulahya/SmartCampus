package ma.ensa.smartcampus.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import ma.ensa.smartcampus.auth.MicrosoftOidcClient;
import ma.ensa.smartcampus.dto.MicrosoftLogin;
import ma.ensa.smartcampus.exception.AccountDecisionException;
import ma.ensa.smartcampus.service.MicrosoftAccountService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping(path = "/api/microsoft", produces = MediaType.APPLICATION_JSON_VALUE)
public class MicrosoftController {
    private final Optional<MicrosoftOidcClient> microsoft;
    private final MicrosoftAccountService accounts;

    @GetMapping("/status")
    public MicrosoftLogin.Status status() {
        return new MicrosoftLogin.Status(microsoft.isPresent());
    }

    @PostMapping("/start")
    public MicrosoftLogin.Start start(HttpServletRequest request) {
        return client().start(request);
    }

    @PostMapping(path = "/finish", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MicrosoftLogin.Result finish(@Valid @RequestBody MicrosoftLogin.Callback callback) {
        return accounts.signIn(client().finish(callback));
    }

    @PostMapping(path = "/recover", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MicrosoftLogin.Result recover(@Valid @RequestBody MicrosoftLogin.Recovery request) {
        return accounts.recover(request);
    }

    private MicrosoftOidcClient client() {
        return microsoft.orElseThrow(() ->
                new AccountDecisionException(HttpStatus.SERVICE_UNAVAILABLE, "Connexion Microsoft indisponible."));
    }
}
