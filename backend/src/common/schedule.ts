import { BookingFormat, ScheduleDto } from './dto/schedule.dto';
import { SLOT_DURATION_MINUTES } from './time';

export interface ScheduleRow {
  id: number;
  admin_profile_id: number;
  working_days: string;
  start_time: string;
  end_time: string;
  format: BookingFormat;
  max_participants: number | null;
  updated_at: string;
}

export function parseSchedule(row: ScheduleRow): ScheduleDto {
  return {
    workingDays: JSON.parse(row.working_days) as number[],
    startTime: row.start_time,
    endTime: row.end_time,
    format: row.format,
    maxParticipants: row.format === 'group' ? row.max_participants : 1,
    slotDurationMinutes: SLOT_DURATION_MINUTES,
  };
}

export function capacityOf(schedule: ScheduleDto): number {
  return schedule.format === 'group' ? schedule.maxParticipants ?? 1 : 1;
}
