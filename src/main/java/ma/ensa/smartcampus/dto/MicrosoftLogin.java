package ma.ensa.smartcampus.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class MicrosoftLogin {
    private MicrosoftLogin() {}

    public record Status(boolean enabled) {}
    public enum Step { REGISTER, RECOVER, MFA, PENDING, AUTHENTICATED }
    public record Result(Step step, String email, String proof, MfaSetup setup, LoginResponse session) {}
    public record Recovery(@NotBlank @Size(max = 2048) String proof,
                           @NotBlank @Size(max = 72) String password) {}
    public record Start(String url, String flow) {}
    public record Callback(@NotBlank @Size(max = 8192) String code,
                           @NotBlank @Size(max = 256) String state,
                           @NotBlank @Size(max = 4096) String flow) {}
}
