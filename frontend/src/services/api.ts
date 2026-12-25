import axios from 'axios';
import type {
  AdminMe,
  Booking,
  DaySlots,
  PublicAdmin,
  Schedule,
  User,
  UserListItem,
} from '@/types';

export type AuthRole = 'admin' | 'client';

export const http = axios.create({ baseURL: '/api' });

let activeRole: AuthRole | null = null;
let unauthorizedHandler: ((role: AuthRole | null) => void) | null = null;

export function setAuthToken(token: string | null, role: AuthRole | null = null): void {
  activeRole = token ? role : null;
  if (token) http.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete http.defaults.headers.common.Authorization;
}

export function setUnauthorizedHandler(handler: (role: AuthRole | null) => void): void {
  unauthorizedHandler = handler;
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    // 403 означает нехватку роли (например, профиль админа ещё не создан),
    // а не недействительный токен — сессию сбрасываем только на 401.
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      error.config?.headers?.Authorization
    ) {
      unauthorizedHandler?.(activeRole);
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join('; ');
    if (data?.message) return data.message;
  }
  return 'Произошла ошибка, попробуйте ещё раз';
}

export const api = {
  users: () => http.get<UserListItem[]>('/users'),
  deleteUser: (id: number) => http.delete<{ ok: true }>(`/users/${id}`),
  me: () => http.get<User>('/auth/me'),
  authStatus: () =>
    http.get<{ user: User; profileComplete: boolean; hasAdminProfile: boolean }>('/auth/status'),
  updateProfile: (data: { firstName: string; lastName: string }) =>
    http.post<{ accessToken: string; user: User }>('/auth/profile', data),
  requestCode: (phone: string) =>
    http.post<{ phone: string; devCode?: string }>('/auth/request-code', { phone }),
  verifyCode: (data: { phone: string; code: string; firstName?: string; lastName?: string }) =>
    http.post<{ accessToken: string; user: User }>('/auth/verify-code', data),

  registerAdmin: (data: {
    firstName: string;
    lastName: string;
    phone: string;
    businessName?: string;
  }) =>
    http.post<{ accessToken: string; user: User; slug: string; calendarUrl: string }>(
      '/admin/register',
      data,
    ),
  registerCurrentAdmin: (businessName?: string) =>
    http.post<{ accessToken: string; user: User; slug: string; calendarUrl: string }>(
      '/admin/register-current',
      { businessName },
    ),
  adminMe: () => http.get<AdminMe>('/admin/me'),
  updateSchedule: (data: {
    format: 'individual' | 'group';
    maxParticipants?: number;
    days: { date: string; startTime: string; endTime: string }[];
    force?: boolean;
  }) => http.put<Schedule>('/admin/schedule', data),
  adminBookings: () => http.get<Booking[]>('/admin/bookings'),

  publicAdmin: (slug: string) => http.get<PublicAdmin>(`/public/${slug}`),
  publicSlots: (slug: string, params: { date?: string; from?: string; to?: string }) =>
    http.get<{ days: DaySlots[] }>(`/public/${slug}/slots`, { params }),

  createBooking: (data: {
    slug: string;
    date: string;
    startTime: string;
    firstName: string;
    lastName: string;
    phone: string;
  }) => http.post<Booking>('/bookings', data),
  cancelBooking: (id: number) => http.delete<Booking>(`/bookings/${id}`),
  clientBookings: () => http.get<Booking[]>('/client/bookings'),
};
