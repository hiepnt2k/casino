package com.casino.api.account;

import com.casino.api.common.ApiException;
import com.casino.api.common.FieldException;
import com.casino.api.wallet.WalletService;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AccountService implements UserDetailsService {

    /** bcrypt ignores everything after this. */
    private static final int MAX_PASSWORD_BYTES = 72;

    private final AccountRepository accounts;
    private final PasswordEncoder encoder;
    private final WalletService wallets;

    AccountService(AccountRepository accounts, PasswordEncoder encoder, WalletService wallets) {
        this.accounts = accounts;
        this.encoder = encoder;
        this.wallets = wallets;
    }

    /** The account and its wallet are made together or not at all. */
    @Transactional
    Account register(String username, String email, String password) {
        var account = save(new Account(username, email, hash("password", password)));
        wallets.open(account.getId());
        return account;
    }

    @Transactional
    Account update(long id, String username, String email) {
        var account = accounts.findById(id).orElseThrow(ApiException::signedOut);
        account.setUsername(username);
        account.setEmail(email);
        return save(account);
    }

    @Transactional
    void changePassword(long id, String current, String next) {
        var account = accounts.findById(id).orElseThrow(ApiException::signedOut);
        if (!encoder.matches(current, account.getPasswordHash())) {
            throw new FieldException(HttpStatus.BAD_REQUEST, "currentPassword", "This is not your current password.");
        }
        account.setPasswordHash(hash("newPassword", next));
    }

    private String hash(String field, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new FieldException(HttpStatus.BAD_REQUEST, field, "This password is too long.");
        }
        return encoder.encode(password);
    }

    /** The unique indexes decide, so two people cannot take the same name at the same moment. */
    private Account save(Account account) {
        try {
            return accounts.saveAndFlush(account);
        } catch (DataIntegrityViolationException exception) {
            var cause = String.valueOf(exception.getMostSpecificCause().getMessage());
            if (cause.contains("accounts_username_key")) {
                throw new FieldException(HttpStatus.CONFLICT, "username", "This username is taken.");
            }
            if (cause.contains("accounts_email_key")) {
                throw new FieldException(HttpStatus.CONFLICT, "email", "This email already has an account.");
            }
            throw exception;
        }
    }

    Optional<Account> find(long id) {
        return accounts.findById(id);
    }

    /** The session remembers the id, which stays the same if the name or email changes. */
    @Override
    public UserDetails loadUserByUsername(String login) {
        var account = accounts.findByLogin(login).orElseThrow(() -> new UsernameNotFoundException("No such account"));
        return User.withUsername(account.getId().toString())
                .password(account.getPasswordHash())
                .authorities("ROLE_PLAYER")
                .build();
    }
}
