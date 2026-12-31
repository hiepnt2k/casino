package com.casino.api.account;

import com.casino.api.account.AuthController.AccountView;
import com.casino.api.account.AuthController.SessionView;
import com.casino.api.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lets the signed-in player change their own account. */
@RestController
@RequestMapping("/api/account")
class ProfileController {

    record Details(@Rules.Username String username, @Rules.EmailAddress String email) {
    }

    record PasswordChange(
            @NotBlank(message = "Enter your current password.") String currentPassword,
            @Rules.NewPassword String newPassword) {
    }

    private final AccountService accounts;
    private final FindByIndexNameSessionRepository<?> sessions;

    ProfileController(AccountService accounts, FindByIndexNameSessionRepository<?> sessions) {
        this.accounts = accounts;
        this.sessions = sessions;
    }

    @PostMapping
    ApiResponse<SessionView> update(@AuthenticationPrincipal UserDetails user, @Valid @RequestBody Details details) {
        var account = accounts.update(Long.parseLong(user.getUsername()), details.username(), details.email());
        return new ApiResponse<>("Your changes are saved.", new SessionView(AccountView.of(account)));
    }

    /** Whoever else was signed in with the old password is signed out. */
    @PostMapping("/password")
    ApiResponse<Void> changePassword(
            @AuthenticationPrincipal UserDetails user, @Valid @RequestBody PasswordChange change, HttpServletRequest request) {
        accounts.changePassword(Long.parseLong(user.getUsername()), change.currentPassword(), change.newPassword());
        var current = request.getSession().getId();
        sessions.findByPrincipalName(user.getUsername()).keySet().stream()
                .filter(id -> !id.equals(current))
                .forEach(sessions::deleteById);
        return ApiResponse.done("Your password is changed.");
    }
}
