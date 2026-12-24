import axios from 'axios';
import type {
  AdminMe,
  Booking,
  DaySlots,
  PublicAdmin,
  Schedule,
  User,
} from '@/types';

export const http = axios.create({ baseURL: '/api' });

export function setAuthToken(token: string | null): void {
  if (token) http.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete http.defaults.headers.common.Authorization;
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join('; ');
    if (data?.message) return data.message;
  }
  return 'Произошла ошибка, попробуйте ещё раз';
}

export const api = {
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
  adminMe: () => http.get<AdminMe>('/admin/me'),
  updateSchedule: (data: {
    workingDays: number[];
    startTime: string;
    endTime: string;
    format: 'individual' | 'group';
    maxParticipants?: number;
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
