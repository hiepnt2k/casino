package com.casino.api.account;

import org.springframework.http.HttpStatus;

/** A value that passed the simple checks but cannot be used. */
public class FieldException extends RuntimeException {

    private final HttpStatus status;
    private final String field;

    public FieldException(HttpStatus status, String field, String message) {
        super(message);
        this.status = status;
        this.field = field;
    }

    public HttpStatus status() {
        return status;
    }

    public String field() {
        return field;
    }
}
