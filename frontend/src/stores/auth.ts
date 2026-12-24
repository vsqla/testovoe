import { reactive } from 'vue';
import axios from 'axios';
import { setAuthToken, type AuthRole } from '@/services/api';
import type { User } from '@/types';

export type Role = AuthRole;

function loadToken(key: string): string | null {
  return localStorage.getItem(key);
}

export const auth = reactive({
  adminToken: loadToken('admin_token') as string | null,
  adminUser: null as User | null,
  clientToken: loadToken('client_token') as string | null,
  clientUser: null as User | null,
});

export const authDialog = reactive({
  visible: false,
  role: 'client' as Role,
  title: '',
  // message: '',
});

export const registerDialog = reactive({
  visible: false,
  role: 'client' as Role,
});

export const otpDialog = reactive({
  visible: false,
  role: 'client' as Role,
  phone: '',
  needsName: false,
  firstName: '',
  lastName: '',
  registering: false,
});

export const profileDialog = reactive({
  visible: false,
  role: 'client' as Role,
  firstName: '',
  lastName: '',
});

let authDialogResolve: ((ok: boolean) => void) | null = null;

export function isLoggedIn(role: Role): boolean {
  return !!(role === 'admin' ? auth.adminToken : auth.clientToken);
}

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
  setAuthToken(role ? (role === 'admin' ? auth.adminToken : auth.clientToken) : null, role);
}

/** Открывает модалку входа, если для роли нет токена. Возвращает true после успешного входа. */
export function requireAuth(
  role: Role,
  options?: { title?: string; message?: string },
): Promise<boolean> {
  if (isLoggedIn(role)) return Promise.resolve(true);
  return new Promise((resolve) => {
    authDialog.role = role;
    authDialog.title = 'Вход';
    authDialog.visible = true;
    authDialogResolve = resolve;
  });
}

export function resolveAuthDialog(success: boolean): void {
  authDialog.visible = false;
  const resolve = authDialogResolve;
  authDialogResolve = null;
  resolve?.(success);
}

function isUnauthorized(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

/** Выполняет действие от имени роли, при необходимости показывая модалку входа (и повторяя при 401). */
export async function withAuth<T>(
  role: Role,
  action: () => Promise<T>,
  options?: { title?: string; message?: string },
): Promise<T | null> {
  if (!(await requireAuth(role, options))) return null;
  try {
    return await action();
  } catch (error) {
    if (isUnauthorized(error) && (await requireAuth(role, options))) {
      return await action();
    }
    throw error;
  }
}
