import { get, post } from '../api';

export interface Account {
  id: number;
  username: string;
  email: string;
}

interface Session {
  account: Account | null;
}

export const fetchAccount = async () => (await get<Session>('auth/me')).account;
export const login = async (values: { login: string; password: string }) => (await post<Session>('auth/login', values)).account;
export const register = async (values: { username: string; email: string; password: string }) =>
  (await post<Session>('auth/register', values)).account;
export const logout = () => post<void>('auth/logout');
