package com.casino.api.wallet;

import com.casino.api.common.ApiResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/wallet/stats")
class StatsController {

    private final StatsService stats;

    StatsController(StatsService stats) {
        this.stats = stats;
    }

    @GetMapping
    ApiResponse<StatsService.Stats> stats(@AuthenticationPrincipal UserDetails user) {
        return ApiResponse.of(stats.stats(WalletController.idOf(user)));
    }

    @GetMapping("/balance")
    ApiResponse<StatsService.Balances> balances(
            @AuthenticationPrincipal UserDetails user, @RequestParam(defaultValue = "ALL") StatsService.Range range) {
        return ApiResponse.of(stats.balances(WalletController.idOf(user), range));
    }
}
