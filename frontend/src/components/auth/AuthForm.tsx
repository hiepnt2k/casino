'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, login, register, type FieldErrors } from '@/lib/auth/api';
import { useAccountStore } from '@/stores/accountStore';
import { GOLD, button, focus } from '../tableButtons';

interface Field {
  name: string;
  label: string;
  type?: 'email' | 'password';
  autoComplete: string;
  hint?: string;
}

const LOGIN: Field[] = [
  { name: 'login', label: 'Username or email', autoComplete: 'username' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

const REGISTER: Field[] = [
  { name: 'username', label: 'Username', autoComplete: 'username', hint: '3 to 20 letters, numbers or underscores' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
];

const MODES = {
  login: { title: 'Welcome back', submit: 'Sign in', fields: LOGIN, ask: 'New here?', other: 'Create an account', href: '/register' },
  register: { title: 'Create an account', submit: 'Create account', fields: REGISTER, ask: 'Already have an account?', other: 'Sign in', href: '/login' },
};

/** The server checks every value, so the form only shows what it answers. */
export function AuthForm({ mode }: { mode: keyof typeof MODES }) {
  const { title, submit, fields, ask, other, href } = MODES[mode];
  const router = useRouter();
  const { account, load, setAccount } = useAccountStore();
  const form = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  // Also after a successful submit.
  useEffect(() => {
    if (account) router.replace('/');
  }, [account, router]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '');
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      const password = value('password');
      const signedIn =
        mode === 'login'
          ? await login({ login: value('login'), password })
          : await register({ username: value('username').trim(), email: value('email').trim(), password });
      setAccount(signedIn);
    } catch (error) {
      const refusal = error instanceof ApiError ? error : new ApiError('Something went wrong. Please try again.');
      setErrors(refusal.fields);
      const first = fields.find(({ name }) => refusal.fields[name]);
      if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first.name}"]`)?.focus();
      else setMessage(refusal.message);
    }
    setBusy(false);
  };

  return (
    <>
      <h1 className="m-0 font-display text-4xl leading-none font-bold text-[#f0d78c]">{title}</h1>
      <form ref={form} onSubmit={send} noValidate className="mt-6 grid gap-4">
        {fields.map(({ name, label, type = 'text', autoComplete, hint }) => {
          const error = errors[name];
          const note = error ?? hint;
          const secret = type === 'password';
          return (
            <div key={name}>
              <label htmlFor={name} className="mb-1.5 block text-sm font-bold text-[#e7dcc8]">
                {label}
              </label>
              <div className="relative">
                <input
                  id={name}
                  name={name}
                  type={secret && visible ? 'text' : type}
                  autoComplete={autoComplete}
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  aria-describedby={note ? `${name}-note` : undefined}
                  className={`h-12 w-full rounded-xl border bg-black/40 px-4 text-base text-[#f6f1e7] ${secret ? 'pr-16' : ''} ${error ? 'border-[#ff8f86]' : 'border-[#e4c36a]/35 hover:border-[#e4c36a]/70'} ${focus}`}
                />
                {secret && (
                  <button
                    type="button"
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => setVisible(!visible)}
                    className={`absolute inset-y-1 right-1 cursor-pointer rounded-lg px-3 text-sm font-bold text-[#f0d78c] ${focus}`}
                  >
                    {visible ? 'Hide' : 'Show'}
                  </button>
                )}
              </div>
              {note && (
                <p id={`${name}-note`} className={`m-0 mt-1.5 text-sm leading-tight ${error ? 'text-[#ffb4a8]' : 'text-[#a89b86]'}`}>
                  {note}
                </p>
              )}
            </div>
          );
        })}
        <p role="alert" className="m-0 text-sm leading-tight font-semibold text-[#ffb4a8] empty:hidden">
          {message}
        </p>
        <button type="submit" disabled={busy} className={`${button} ${GOLD} min-h-12 w-full`}>
          {busy ? 'One moment…' : submit}
        </button>
      </form>
      <p className="m-0 mt-5 text-center text-sm text-[#a89b86]">
        {ask}{' '}
        <Link href={href} className={`rounded font-bold text-[#f0d78c] underline-offset-4 hover:underline ${focus}`}>
          {other}
        </Link>
      </p>
    </>
  );
}
