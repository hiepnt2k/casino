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
export const login = async (values: { login: string; password: string }) => (await post<Session>('auth/login', values)).data.account;
export const register = async (values: { username: string; email: string; password: string }) =>
  (await post<Session>('auth/register', values)).data.account;
export const updateAccount = async (values: { username: string; email: string }) => post<Session>('account', values);
/** Signs out every other device. */
export const changePassword = (values: { currentPassword: string; newPassword: string }) => post<null>('account/password', values);
export const logout = () => post<null>('auth/logout');
