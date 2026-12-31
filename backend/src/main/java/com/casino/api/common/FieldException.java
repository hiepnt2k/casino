package com.casino.api.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

/** A value that passed the simple checks but cannot be used. */
public class FieldException extends ApiException {

    private final String field;

    public FieldException(HttpStatus status, String field, String message) {
        super(status, message);
        this.field = field;
    }

    @Override
    public Map<String, String> errors() {
        return Map.of(field, getMessage());
    }
}
