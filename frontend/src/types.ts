export interface User {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  createdAt: string;
}

export interface UserListItem extends User {
  isAdmin: boolean;
}

export type BookingFormat = 'individual' | 'group';

export interface ScheduleDay {
  date: string;
  startTime: string;
  endTime: string;
}

export interface Schedule {
  format: BookingFormat;
  maxParticipants: number | null;
  slotDurationMinutes: number;
  days: ScheduleDay[];
}

export interface AdminProfile {
  id: number;
  businessName: string | null;
  slug: string;
  calendarUrl: string;
  createdAt: string;
}

export interface AdminMe {
  user: User;
  adminProfile: AdminProfile;
  schedule: Schedule;
}

export interface Slot {
  start: string;
  end: string;
  capacity: number;
  booked: number;
  available: number;
}

export interface DaySlots {
  date: string;
  workingDay: boolean;
  slots: Slot[];
}

export interface PublicAdmin {
  adminName: string;
  businessName: string | null;
  slug: string;
  schedule: Schedule;
}

export interface Booking {
  id: number;
  adminProfileId: number;
  adminName: string;
  businessName: string | null;
  slug: string;
  clientId: number;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  date: string;
  startTime: string;
  endTime: string;
  format: 'individual' | 'group';
  status: 'confirmed' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
}
