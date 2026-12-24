import { BookingFormat, ScheduleDto } from './dto/schedule.dto';
import { SLOT_DURATION_MINUTES, TimeWindow } from './time';

export interface ScheduleRow {
  id: number;
  admin_profile_id: number;
  format: BookingFormat;
  max_participants: number | null;
  updated_at: string;
}

export interface ScheduleDayRow {
  id: number;
  schedule_id: number;
  day_date: string;
  start_time: string;
  end_time: string;
}

export function parseSchedule(row: ScheduleRow, dayRows: ScheduleDayRow[] = []): ScheduleDto {
  return {
    format: row.format,
    maxParticipants: row.format === 'group' ? row.max_participants : 1,
    slotDurationMinutes: SLOT_DURATION_MINUTES,
    days: [...dayRows]
      .sort((a, b) => a.day_date.localeCompare(b.day_date))
      .map((d) => ({ date: d.day_date, startTime: d.start_time, endTime: d.end_time })),
  };
}

export function capacityOf(schedule: Pick<ScheduleDto, 'format' | 'maxParticipants'>): number {
  return schedule.format === 'group' ? schedule.maxParticipants ?? 1 : 1;
}

/** Возвращает рабочее окно для конкретной календарной даты или null, если это выходной. */
export function dayWindowOf(schedule: ScheduleDto, date: string): TimeWindow | null {
  const day = schedule.days.find((d) => d.date === date);
  return day ? { startTime: day.startTime, endTime: day.endTime } : null;
}

export function dayWindowsOf(schedule: ScheduleDto, date: string): TimeWindow[] {
  return schedule.days
    .filter((day) => day.date === date)
    .map((day) => ({ startTime: day.startTime, endTime: day.endTime }));
}
