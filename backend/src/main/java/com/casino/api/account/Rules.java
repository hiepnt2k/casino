package com.casino.api.account;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

/** What an account's values have to look like, wherever they are entered. */
final class Rules {

    @NotBlank(message = "Choose a username.")
    @Pattern(regexp = "|[A-Za-z0-9_]{3,20}", message = "Use 3 to 20 letters, numbers or underscores.")
    @Constraint(validatedBy = {})
    @Retention(RetentionPolicy.RUNTIME)
    @interface Username {
        String message() default "";
        Class<?>[] groups() default {};
        Class<? extends Payload>[] payload() default {};
    }

    @NotBlank(message = "Enter your email.")
    @Size(max = 254, message = "This email is too long.")
    @Email(regexp = "|[^@\\s\\x00]+@[^@\\s\\x00]+\\.[^@\\s\\x00]+", message = "This does not look like an email.")
    @Constraint(validatedBy = {})
    @Retention(RetentionPolicy.RUNTIME)
    @interface EmailAddress {
        String message() default "";
        Class<?>[] groups() default {};
        Class<? extends Payload>[] payload() default {};
    }

    @NotBlank(message = "Choose a password.")
    @Size(min = 8, message = "Use at least 8 characters.")
    @Constraint(validatedBy = {})
    @Retention(RetentionPolicy.RUNTIME)
    @interface NewPassword {
        String message() default "";
        Class<?>[] groups() default {};
        Class<? extends Payload>[] payload() default {};
    }

    private Rules() {
    }
}
