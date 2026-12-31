package com.casino.api.wallet;

import com.casino.api.common.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The wallet of whoever is signed in.
 *
 * <p>The games still run in the browser, so the amount of a win is what the browser says it is. That is fine for
 * play money only. Before a balance is worth anything, the games themselves have to be dealt here.
 */
@RestController
@RequestMapping("/api/wallet")
class WalletController {

    /**
     * Negative for a bet, positive for a win. Returned, which may be left out, is for a bet
     * that was taken back before it was played.
     */
    record Change(
            @NotNull UUID id,
            @Pattern(regexp = "poker|blackjack|baccarat|roulette|craps|slots|bingo", message = "There is no such game.")
            String game,
            @NotNull @Digits(integer = 9, fraction = 2, message = "This is not an amount of money.") BigDecimal amount,
            Boolean returned) {
    }

    record WalletView(BigDecimal balance) {
    }

    /** Next is what to ask for to get the entries before these, or null at the end. */
    record History(List<WalletService.Entry> entries, Long next) {
    }

    record Collected(BigDecimal balance, WalletService.Daily daily) {
    }

    private static final int PAGE = 50;

    private final WalletService wallets;

    WalletController(WalletService wallets) {
        this.wallets = wallets;
    }

    @GetMapping
    ApiResponse<WalletView> show(@AuthenticationPrincipal UserDetails user) {
        return ApiResponse.of(new WalletView(wallets.balance(idOf(user))));
    }

    @GetMapping("/changes")
    ApiResponse<History> history(
            @AuthenticationPrincipal UserDetails user, @RequestParam(defaultValue = "" + Long.MAX_VALUE) long before) {
        // One more than shown tells whether there are more.
        var entries = wallets.history(idOf(user), before, PAGE + 1);
        if (entries.size() <= PAGE) {
            return ApiResponse.of(new History(entries, null));
        }
        var shown = entries.subList(0, PAGE);
        return ApiResponse.of(new History(shown, shown.getLast().seq()));
    }

    @PostMapping("/changes")
    ApiResponse<WalletView> change(@AuthenticationPrincipal UserDetails user, @Valid @RequestBody Change change) {
        var kind = Boolean.TRUE.equals(change.returned()) ? "return" : "play";
        return ApiResponse.of(new WalletView(wallets.change(idOf(user), change.id(), kind, change.game(), change.amount())));
    }

    @PostMapping("/refill")
    ApiResponse<WalletView> refill(@AuthenticationPrincipal UserDetails user) {
        return new ApiResponse<>("Your wallet is topped up.", new WalletView(wallets.refill(idOf(user))));
    }

    @GetMapping("/daily")
    ApiResponse<WalletService.Daily> daily(@AuthenticationPrincipal UserDetails user) {
        return ApiResponse.of(wallets.daily(idOf(user)));
    }

    @PostMapping("/daily")
    ApiResponse<Collected> collectDaily(@AuthenticationPrincipal UserDetails user) {
        var daily = wallets.collectDaily(idOf(user));
        return new ApiResponse<>("Your daily bonus is in your wallet.", new Collected(wallets.balance(idOf(user)), daily));
    }

    static long idOf(UserDetails user) {
        return Long.parseLong(user.getUsername());
    }
}
