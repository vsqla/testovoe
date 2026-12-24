import { BadRequestException, Injectable } from '@nestjs/common';
import { AdminService } from '../admin/admin.service';
import { DatabaseService } from '../database/database.service';
import { UsersService } from '../users/users.service';
import { capacityOf, dayWindowsOf } from '../common/schedule';
import {
  addDays,
  generateSlotStarts,
  isTimeString,
  isValidDate,
  slotEnd,
  todayDate,
} from '../common/time';
import { DaySlotsDto, GetSlotsResponseDto, SlotDto } from '../common/dto/slot.dto';
import { PublicAdminDto } from './dto/public.dto';
import { ScheduleDto } from '../common/dto/schedule.dto';

const MAX_RANGE_DAYS = 31;

@Injectable()
export class SlotsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly admin: AdminService,
  ) {}

  getPublicAdmin(slug: string): PublicAdminDto {
    const profile = this.admin.getProfileBySlug(slug);
    const user = this.users.getByIdOrFail(profile.user_id);
    return {
      adminName: `${user.first_name} ${user.last_name}`.trim(),
      businessName: profile.business_name,
      slug: profile.slug,
      schedule: this.admin.getSchedule(profile.id),
    };
  }

  getSlots(slug: string, date?: string, from?: string, to?: string): GetSlotsResponseDto {
    const publicAdmin = this.getPublicAdmin(slug);
    const schedule = publicAdmin.schedule;
    let dates: string[];

    if (date) {
      if (!isValidDate(date)) throw new BadRequestException('Некорректная дата (ожидается YYYY-MM-DD)');
      dates = [date];
    } else {
      const start = from || todayDate();
      const end = to || addDays(start, 13);
      if (!isValidDate(start) || !isValidDate(end)) {
        throw new BadRequestException('Некорректная дата (ожидается YYYY-MM-DD)');
      }
      if (end < start) throw new BadRequestException('Дата «до» раньше даты «от»');
      const span = Math.round((Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000);
      if (span > MAX_RANGE_DAYS) {
        throw new BadRequestException(`Максимальный диапазон — ${MAX_RANGE_DAYS} дней`);
      }
      dates = Array.from({ length: span + 1 }, (_, i) => addDays(start, i));
    }

    const profile = this.admin.getProfileBySlug(slug);
    const capacity = capacityOf(schedule);
    const days: DaySlotsDto[] = dates.map((d) => {
      const windows = dayWindowsOf(schedule, d);
      if (!windows.length) return { date: d, workingDay: false, slots: [] };

      const starts = [...new Set(windows.flatMap((window) => generateSlotStarts(window)))].sort();
      const counts = new Map<string, number>();
      if (starts.length > 0) {
        const rows = this.db.db
          .prepare(
            `SELECT start_time, COUNT(*) AS cnt FROM bookings
             WHERE admin_profile_id = ? AND slot_date = ? AND status = 'confirmed'
             GROUP BY start_time`,
          )
          .all(profile.id, d) as Array<{ start_time: string; cnt: number }>;
        for (const r of rows) counts.set(r.start_time, r.cnt);
      }

      const slots: SlotDto[] = starts.map((start) => {
        const booked = counts.get(start) ?? 0;
        return {
          start,
          end: slotEnd(start),
          capacity,
          booked,
          available: Math.max(0, capacity - booked),
        };
      });
      return { date: d, workingDay: true, slots };
    });

    return { days };
  }

  assertValidSlot(schedule: ScheduleDto, date: string, startTime: string): void {
    if (!isValidDate(date)) {
      throw new BadRequestException('Некорректная дата (ожидается YYYY-MM-DD)');
    }
    if (!isTimeString(startTime)) {
      throw new BadRequestException('Некорректное время (ожидается HH:mm)');
    }
    const windows = dayWindowsOf(schedule, date);
    if (!windows.length) {
      throw new BadRequestException('Этот день не является рабочим');
    }
    if (!windows.some((window) => generateSlotStarts(window).includes(startTime))) {
      throw new BadRequestException('Выбранное время не соответствует расписанию на эту дату');
    }
  }
}
