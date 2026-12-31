package com.casino.api.common;

/** Every success has this shape: a text for the player and what was asked for. Refusals come from ApiErrors. */
public record ApiResponse<T>(String message, T data) {

    /** For reading, where there is nothing to announce. */
    public static <T> ApiResponse<T> of(T data) {
        return new ApiResponse<>("OK", data);
    }

    /** For something that was done, with nothing to give back. */
    public static ApiResponse<Void> done(String message) {
        return new ApiResponse<>(message, null);
    }
}
