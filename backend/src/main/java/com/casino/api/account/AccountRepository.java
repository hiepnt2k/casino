package com.casino.api.account;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AccountRepository extends JpaRepository<Account, Long> {

    /** A username never contains an @, so a login matches one account at most. */
    @Query("select a from Account a where lower(a.username) = lower(:login) or lower(a.email) = lower(:login)")
    Optional<Account> findByLogin(String login);
}
