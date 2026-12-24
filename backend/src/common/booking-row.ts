import { BookingDto } from './dto/booking.dto';
import { BookingFormat } from './dto/schedule.dto';

export interface BookingJoinRow {
  id: number;
  admin_profile_id: number;
  admin_first_name: string;
  admin_last_name: string;
  business_name: string | null;
  slug: string;
  client_id: number;
  client_first_name: string;
  client_last_name: string;
  client_phone: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  format: BookingFormat;
  status: 'confirmed' | 'cancelled';
  created_at: string;
  cancelled_at: string | null;
}

export const BOOKING_SELECT = `
  SELECT b.id, b.admin_profile_id,
         au.first_name AS admin_first_name, au.last_name AS admin_last_name,
         ap.business_name, ap.slug,
         b.client_id,
         cu.first_name AS client_first_name, cu.last_name AS client_last_name,
         cu.phone AS client_phone,
         b.slot_date, b.start_time, b.end_time, b.format, b.status,
         b.created_at, b.cancelled_at
  FROM bookings b
  JOIN admin_profiles ap ON ap.id = b.admin_profile_id
  JOIN users au ON au.id = ap.user_id
  JOIN users cu ON cu.id = b.client_id
`;

export function toBookingDto(row: BookingJoinRow): BookingDto {
  return {
    id: row.id,
    adminProfileId: row.admin_profile_id,
    adminName: `${row.admin_first_name} ${row.admin_last_name}`.trim(),
    businessName: row.business_name,
    slug: row.slug,
    clientId: row.client_id,
    clientFirstName: row.client_first_name,
    clientLastName: row.client_last_name,
    clientPhone: row.client_phone,
    date: row.slot_date,
    startTime: row.start_time,
    endTime: row.end_time,
    format: row.format,
    status: row.status,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}
