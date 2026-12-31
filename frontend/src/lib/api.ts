/** Calls to the server in backend/. */

export type FieldErrors = Record<string, string>;

/** A refusal with a text for the player, and what is wrong with single fields. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** Undefined when the server could not be reached at all. */
    readonly status?: number,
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
    response = await fetch(`/api/${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new ApiError(UNREACHABLE);
  }
  if (response.ok) return response;
  // The proxy answers 500 when nobody is behind it.
  if (response.status >= 500) throw new ApiError(UNREACHABLE);
  const problem = await response.json().catch(() => null);
  throw new ApiError(problem?.detail ?? 'Something went wrong. Please try again.', response.status, problem?.errors);
}

export async function get<T>(path: string): Promise<T> {
  return (await call(path)).json();
}

/** Undefined where the server has nothing to say. */
export async function post<T>(path: string, body?: object): Promise<T> {
  // The first answer of the server sets the token that every change has to carry.
  if (!csrfToken()) await call('auth/me');
  const response = await call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrfToken() ?? '' },
    body: body && JSON.stringify(body),
    // A bet still arrives when the tab is closed right after it.
    keepalive: true,
  });
  return response.status === 204 ? (undefined as T) : response.json();
}
