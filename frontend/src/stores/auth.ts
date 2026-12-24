import { reactive } from 'vue';
import { setAuthToken } from '@/services/api';
import type { User } from '@/types';

export type Role = 'admin' | 'client';

function loadToken(key: string): string | null {
  return localStorage.getItem(key);
}

export const auth = reactive({
  adminToken: loadToken('admin_token') as string | null,
  adminUser: null as User | null,
  clientToken: loadToken('client_token') as string | null,
  clientUser: null as User | null,
});

export function setSession(role: Role, accessToken: string, user: User): void {
  localStorage.setItem(`${role}_token`, accessToken);
  if (role === 'admin') {
    auth.adminToken = accessToken;
    auth.adminUser = user;
  } else {
    auth.clientToken = accessToken;
    auth.clientUser = user;
  }
}

export function clearSession(role: Role): void {
  localStorage.removeItem(`${role}_token`);
  if (role === 'admin') {
    auth.adminToken = null;
    auth.adminUser = null;
  } else {
    auth.clientToken = null;
    auth.clientUser = null;
  }
}

/** Устанавливает нужный токен перед запросом (роли могут быть авторизованы одновременно). */
export function applyToken(role: Role | null): void {
  setAuthToken(role ? (role === 'admin' ? auth.adminToken : auth.clientToken) : null);
}
