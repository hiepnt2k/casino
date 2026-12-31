'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { changePassword, updateAccount } from '@/lib/auth/api';
import { useAccountStore } from '@/stores/accountStore';
import { GOLD, PLAIN, focus } from '../tableButtons';
import { EMAIL, FieldForm, USERNAME, type Field } from './FieldForm';

const DETAILS: Field[] = [USERNAME, EMAIL];

const PASSWORDS: Field[] = [
  { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
  { name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
];

const card = 'rounded-3xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.88)] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-8';
const heading = 'm-0 text-xl font-extrabold text-[#f6f1e7]';
const about = 'm-0 mt-1 mb-6 text-sm text-[#a89b86]';

/** Where players change what they signed up with. */
export function Profile() {
  const router = useRouter();
  const { account, load } = useAccountStore();

  useEffect(() => {
    if (account === null) router.replace('/login');
  }, [account, router]);

  /** Signed out elsewhere, or the session ran out: ask again who this is, which leads to the sign-in page. */
  const guarded = async (job: () => Promise<string>) => {
    try {
      return await job();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) await load();
      throw error;
    }
  };

  if (!account) return <p className="m-0 text-center text-[#a89b86]">One moment…</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
      <div className={`${card} flex flex-wrap items-center gap-x-5 gap-y-4 lg:col-span-2`}>
        <span aria-hidden className={`grid size-16 shrink-0 place-items-center rounded-full text-3xl sm:size-20 sm:text-4xl font-extrabold uppercase ${GOLD}`}>
          {account.username[0]}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 font-display truncate text-4xl leading-tight lining-nums font-bold text-[#f0d78c] sm:text-5xl">{account.username}</h1>
          <p className="m-0 truncate text-[#a89b86]">{account.email}</p>
        </div>
        <Link href="/" className={`grid min-h-11 place-items-center rounded-xl px-5 text-sm font-extrabold transition hover:border-[#e4c36a] max-sm:w-full ${PLAIN} ${focus}`}>
          Back to games
        </Link>
      </div>

      <section className={card}>
        <h2 className={heading}>Details</h2>
        <p className={about}>You can sign in with either of these.</p>
        <FieldForm
          fields={DETAILS}
          values={{ username: account.username, email: account.email }}
          submit="Save changes"
          onSubmit={({ username, email }) =>
            guarded(async () => {
              const { message, data } = await updateAccount({ username: username.trim(), email: email.trim() });
              useAccountStore.setState({ account: data.account });
              return message;
            })
          }
        />
      </section>

      <section className={card}>
        <h2 className={heading}>Password</h2>
        <p className={about}>Changing it signs out your other devices.</p>
        <FieldForm
          fields={PASSWORDS}
          submit="Change password"
          onSubmit={({ currentPassword, newPassword }) => guarded(async () => (await changePassword({ currentPassword, newPassword })).message)}
        />
      </section>
    </div>
  );
}
