'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { login, register } from '@/lib/auth/api';
import { useAccountStore } from '@/stores/accountStore';
import { focus } from '../tableButtons';
import { EMAIL, FieldForm, USERNAME, type Field } from './FieldForm';

const LOGIN: Field[] = [
  { name: 'login', label: 'Username or email', autoComplete: 'username' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

const REGISTER: Field[] = [
  USERNAME,
  EMAIL,
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
];

const MODES = {
  login: { title: 'Welcome back', submit: 'Sign in', fields: LOGIN, ask: 'New here?', other: 'Create an account', href: '/register' },
  register: { title: 'Create an account', submit: 'Create account', fields: REGISTER, ask: 'Already have an account?', other: 'Sign in', href: '/login' },
};

export function AuthForm({ mode }: { mode: keyof typeof MODES }) {
  const { title, submit, fields, ask, other, href } = MODES[mode];
  const router = useRouter();
  const { account, enter } = useAccountStore();

  // Also after a successful submit.
  useEffect(() => {
    if (account) router.replace('/');
  }, [account, router]);

  const send = async ({ login: name, username, email, password }: Record<string, string>) =>
    enter(
      mode === 'login'
        ? await login({ login: name, password })
        : await register({ username: username.trim(), email: email.trim(), password }),
    );

  return (
    <>
      <h1 className="m-0 mb-6 font-display text-4xl leading-none font-bold text-[#f0d78c]">{title}</h1>
      <FieldForm fields={fields} submit={submit} onSubmit={send} />
      <p className="m-0 mt-5 text-center text-sm text-[#a89b86]">
        {ask}{' '}
        <Link href={href} className={`rounded font-bold text-[#f0d78c] underline-offset-4 hover:underline ${focus}`}>
          {other}
        </Link>
      </p>
    </>
  );
}
