package com.casino.api.account;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Logging out is handled by Spring Security, see SecurityConfig. */
@RestController
@RequestMapping("/api/auth")
class AuthController {

    record RegisterRequest(
            @Rules.Username String username, @Rules.EmailAddress String email, @Rules.NewPassword String password) {
    }

    record LoginRequest(
            @NotBlank(message = "Enter your username or email.") String login,
            @NotBlank(message = "Enter your password.") String password) {
    }

    record AccountView(long id, String username, String email) {
        static AccountView of(Account account) {
            return new AccountView(account.getId(), account.getUsername(), account.getEmail());
        }
    }

    /** The account is null for a guest. */
    record SessionView(AccountView account) {
    }

    private final AccountService accounts;
    private final AuthenticationManager authentication;
    private final SecurityContextRepository contexts;

    AuthController(AccountService accounts, AuthenticationManager authentication, SecurityContextRepository contexts) {
        this.accounts = accounts;
        this.authentication = authentication;
        this.contexts = contexts;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    SessionView register(@Valid @RequestBody RegisterRequest body, HttpServletRequest request, HttpServletResponse response) {
        accounts.register(body.username(), body.email(), body.password());
        return signIn(body.username(), body.password(), request, response);
    }

    @PostMapping("/login")
    SessionView login(@Valid @RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        return signIn(body.login().strip(), body.password(), request, response);
    }

    @GetMapping("/me")
    SessionView me(@AuthenticationPrincipal UserDetails user) {
        return user == null ? new SessionView(null) : view(user.getUsername());
    }

    private SessionView signIn(String login, String password, HttpServletRequest request, HttpServletResponse response) {
        var user = authentication.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(login, password));
        // A session id from before the sign-in must not carry over.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(user);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return view(user.getName());
    }

    private SessionView view(String id) {
        return new SessionView(accounts.find(Long.parseLong(id)).map(AccountView::of).orElse(null));
    }
}
