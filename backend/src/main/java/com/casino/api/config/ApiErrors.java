package com.casino.api.config;

import com.casino.api.account.FieldException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Every refusal is a problem document. Its "errors" says what is wrong with which field. */
@RestControllerAdvice
class ApiErrors {

    @ExceptionHandler
    ProblemDetail invalid(MethodArgumentNotValidException exception) {
        var errors = new LinkedHashMap<String, String>();
        exception.getBindingResult().getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return problem(HttpStatus.BAD_REQUEST, "Please check the form.", errors);
    }

    @ExceptionHandler
    ProblemDetail refused(FieldException exception) {
        return problem(exception.status(), exception.getMessage(), Map.of(exception.field(), exception.getMessage()));
    }

    /** Does not say whether the account exists. */
    @ExceptionHandler
    ProblemDetail signInFailed(AuthenticationException exception) {
        return problem(HttpStatus.UNAUTHORIZED, "Wrong username, email or password.", Map.of());
    }

    private static ProblemDetail problem(HttpStatus status, String detail, Map<String, String> errors) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("errors", errors);
        return problem;
    }
}
