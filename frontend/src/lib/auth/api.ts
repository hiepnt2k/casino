/** Calls to the account server, see backend/. */

export interface Account {
  id: number;
  username: string;
  email: string;
}

export type FieldErrors = Record<string, string>;

/** A refusal with a text for the player, and what is wrong with single fields. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly fields: FieldErrors = {},
  ) {
    super(message);
  }
}

const UNREACHABLE = 'The account server is not answering. Please try again later.';

function csrfToken(): string | undefined {
  return document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
    ?.slice('XSRF-TOKEN='.length);
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new ApiError(UNREACHABLE);
  }
  if (response.ok) return response;
  const problem = await response.json().catch(() => null);
  // Anything that is not a problem document comes from the proxy, not from the account server.
  throw new ApiError(problem?.detail ?? UNREACHABLE, problem?.errors);
}

async function post(path: string, body?: object): Promise<Response> {
  // The first answer of the server sets the token that every change has to carry.
  if (!csrfToken()) await call('me');
  return call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrfToken() ?? '' },
    body: body && JSON.stringify(body),
  });
}

const account = async (response: Response): Promise<Account | null> => (await response.json()).account;

export const fetchAccount = async () => account(await call('me'));
export const login = async (values: { login: string; password: string }) => account(await post('login', values));
export const register = async (values: { username: string; email: string; password: string }) =>
  account(await post('register', values));
export const logout = async () => void (await post('logout'));
