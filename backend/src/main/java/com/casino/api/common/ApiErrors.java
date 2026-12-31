package com.casino.api.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Every refusal is a problem document (RFC 9457). Its "detail" is a text for the player, its "errors" says what is
 * wrong with which field. The base class knows the status of everything Spring itself refuses.
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    static final String UNEXPECTED = "Something went wrong on our side. Please try again later.";

    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler
    ProblemDetail refused(ApiException exception) {
        return problem(exception.status(), exception.getMessage(), exception.errors());
    }

    /** Does not say whether the account exists. */
    @ExceptionHandler
    ProblemDetail signInFailed(BadCredentialsException exception) {
        return problem(HttpStatus.UNAUTHORIZED, "Wrong username, email or password.");
    }

    @ExceptionHandler
    ProblemDetail guest(InsufficientAuthenticationException exception) {
        return problem(HttpStatus.UNAUTHORIZED, "Please sign in.");
    }

    /** In practice a missing or old CSRF token. */
    @ExceptionHandler
    ProblemDetail denied(AccessDeniedException exception) {
        return problem(HttpStatus.FORBIDDEN, "This request was refused. Please reload the page and try again.");
    }

    /** Our own fault, so the log gets the cause and the player does not. A sign-in that breaks also ends here. */
    @ExceptionHandler
    ProblemDetail unexpected(Exception exception, WebRequest request) {
        log.error("Unexpected error, {}", request.getDescription(false), exception);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, UNEXPECTED);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var errors = new LinkedHashMap<String, String>();
        exception.getBindingResult().getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return handleExceptionInternal(exception, problem(status, "Please check the form.", errors), headers, status, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return handleExceptionInternal(exception, problem(status, "The request could not be read."), headers, status, request);
    }

    /** Everything the base class answers passes here. */
    @Override
    protected ResponseEntity<Object> createResponseEntity(
            Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (body instanceof ProblemDetail problem && (problem.getProperties() == null || !problem.getProperties().containsKey("errors"))) {
            problem.setProperty("errors", Map.of());
        }
        return super.createResponseEntity(body, headers, status, request);
    }

    static ProblemDetail problem(HttpStatusCode status, String detail) {
        return problem(status, detail, Map.of());
    }

    private static ProblemDetail problem(HttpStatusCode status, String detail, Map<String, String> errors) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("errors", errors);
        return problem;
    }
}
