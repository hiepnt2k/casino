'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { changePassword, updateAccount } from '@/lib/auth/api';
import { useAccountStore } from '@/stores/accountStore';
import { GOLD } from '../tableButtons';
import { EMAIL, FieldForm, USERNAME, type Field } from './FieldForm';

const DETAILS: Field[] = [USERNAME, EMAIL];

const PASSWORDS: Field[] = [
  { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
  { name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
];

const heading = 'm-0 mb-4 text-lg font-extrabold text-[#f6f1e7]';

/** Where players change what they signed up with. */
export function Profile() {
  const router = useRouter();
  const { account, load } = useAccountStore();

  useEffect(() => {
    if (account === null) router.replace('/login');
  }, [account, router]);

  /** Signed out elsewhere, or the session ran out: ask again who this is, which leads to the sign-in page. */
  const guarded = async (job: () => Promise<void>) => {
    try {
      await job();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) await load();
      throw error;
    }
  };

  if (!account) return <p className="m-0 text-center text-[#a89b86]">One moment…</p>;

  return (
    <>
      <div className="flex items-center gap-4">
        <span aria-hidden className={`grid size-14 shrink-0 place-items-center rounded-full text-2xl font-extrabold uppercase ${GOLD}`}>
          {account.username[0]}
        </span>
        <div className="min-w-0">
          <h1 className="m-0 font-display text-4xl leading-none font-bold text-[#f0d78c]">Your profile</h1>
          <p className="m-0 mt-1 truncate text-sm text-[#a89b86]">{account.username}</p>
        </div>
      </div>

      <section className="mt-7">
        <h2 className={heading}>Details</h2>
        <FieldForm
          fields={DETAILS}
          values={{ username: account.username, email: account.email }}
          submit="Save changes"
          done="Your changes are saved."
          onSubmit={({ username, email }) =>
            guarded(async () => useAccountStore.setState({ account: await updateAccount({ username: username.trim(), email: email.trim() }) }))
          }
        />
      </section>

      <section className="mt-7 border-t border-[#e4c36a]/20 pt-6">
        <h2 className={heading}>Password</h2>
        <FieldForm
          fields={PASSWORDS}
          submit="Change password"
          done="Your password is changed. Other devices are signed out."
          onSubmit={({ currentPassword, newPassword }) => guarded(() => changePassword({ currentPassword, newPassword }))}
        />
      </section>
    </>
  );
}
