package com.casino.api.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

/** A refusal with a text for the player. Throw it from anywhere: ApiErrors turns it into the answer. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    /** The session is still there, but its account is not. */
    public static ApiException signedOut() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in.");
    }

    public HttpStatus status() {
        return status;
    }

    /** What is wrong with single fields. */
    public Map<String, String> errors() {
        return Map.of();
    }
}
