'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ApiError, type FieldErrors } from '@/lib/api';
import { showError } from '@/stores/toastStore';
import { GOLD, button, focus } from '../tableButtons';

export interface Field {
  name: string;
  label: string;
  type?: 'email' | 'password';
  autoComplete: string;
  hint?: string;
}

export const USERNAME: Field = { name: 'username', label: 'Username', autoComplete: 'username', hint: '3 to 20 letters, numbers or underscores' };
export const EMAIL: Field = { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' };

interface Props {
  fields: Field[];
  /** What the fields start with. */
  values?: Record<string, string>;
  submit: string;
  /** Gives a text to show if the player stays on the page. Fails with an ApiError to say what is wrong. */
  onSubmit: (values: Record<string, string>) => Promise<string | void>;
}

/** The server checks every value. Every refusal is a toast, and what is wrong with a field is also said below it. */
export function FieldForm({ fields, values, submit, onSubmit }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [visible, setVisible] = useState(false);

  const input = (name: string) => form.current?.querySelector<HTMLInputElement>(`[name="${name}"]`);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setDone('');
    setErrors({});
    try {
      const text = await onSubmit(Object.fromEntries(fields.map(({ name }) => [name, String(data.get(name) ?? '')])));
      setDone(text ?? '');
      setVisible(false);
      for (const { name, type } of fields) {
        const secret = type === 'password' && text ? input(name) : null;
        if (secret) secret.value = '';
      }
    } catch (error) {
      const wrong = error instanceof ApiError ? error.fields : {};
      setErrors(wrong);
      const first = fields.find(({ name }) => wrong[name]);
      if (first) input(first.name)?.focus();
      showError(error);
    }
    setBusy(false);
  };

  return (
    <form ref={form} onSubmit={send} noValidate className="grid gap-4">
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
                defaultValue={values?.[name]}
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
      <p role="status" className="m-0 text-sm leading-tight font-semibold text-[#9fd8a4] empty:hidden">
        {done}
      </p>
      <button type="submit" disabled={busy} className={`${button} ${GOLD} min-h-12 w-full`}>
        {busy ? 'One moment…' : submit}
      </button>
    </form>
  );
}
