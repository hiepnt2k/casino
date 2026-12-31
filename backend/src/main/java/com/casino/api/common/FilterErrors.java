package com.casino.api.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Around all other filters, for what breaks inside them. Above all that is loading the session while the database is
 * down: the usual error page would load the session again and break the same way.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class FilterErrors extends OncePerRequestFilter {

    private final HandlerExceptionResolver resolver;

    FilterErrors(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver resolver) {
        this.resolver = resolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        try {
            chain.doFilter(request, response);
        } catch (Exception exception) {
            if (response.isCommitted()) {
                throw exception;
            }
            response.reset();
            resolver.resolveException(request, response, null, exception);
        }
    }
}
