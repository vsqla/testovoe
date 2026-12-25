import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { UsersService, toUserDto } from '../users/users.service';
import { normalizePhone } from '../common/phone';
import { parseSchedule, ScheduleDayRow, ScheduleRow } from '../common/schedule';
import { isTimeString, isValidDate, timeToMinutes } from '../common/time';
import { BOOKING_SELECT, BookingJoinRow, toBookingDto } from '../common/booking-row';
import { BookingDto } from '../common/dto/booking.dto';
import { ScheduleDto } from '../common/dto/schedule.dto';
import { WebhooksService } from '../webhooks/webhooks.service';
import {
  AdminMeResponseDto,
  AdminProfileDto,
} from './dto/admin-profile-response.dto';
import { RegisterAdminDto, RegisterAdminResponseDto } from './dto/register-admin.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';

export interface AdminProfileRow {
  id: number;
  user_id: number;
  business_name: string | null;
  slug: string;
  created_at: string;
}

const DEFAULT_SCHEDULE: UpdateScheduleDto = {
  format: 'individual',
  days: [],
};

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly webhooks: WebhooksService,
  ) {}

  calendarUrl(slug: string): string {
    const base = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
    return `${base}/book/${slug}`;
  }

  private generateSlug(): string {
    return randomBytes(6).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8).padEnd(8, 'x');
  }

  register(dto: RegisterAdminDto): RegisterAdminResponseDto {
    const phone = normalizePhone(dto.phone);
    if (this.users.findByPhone(phone)) {
      throw new ConflictException('Пользователь с таким номером уже зарегистрирован');
    }

    const userId = this.db.transaction(() => {
      const user = this.users.create(phone, dto.firstName, dto.lastName);
      const now = new Date().toISOString();

      let slug = this.generateSlug();
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = this.db.db
          .prepare('SELECT 1 FROM admin_profiles WHERE slug = ?')
          .get(slug);
        if (!exists) break;
        slug = this.generateSlug();
      }

      const profileInfo = this.db.db
        .prepare(
          'INSERT INTO admin_profiles (user_id, business_name, slug, created_at) VALUES (?, ?, ?, ?)',
        )
        .run(user.id, dto.businessName?.trim() || null, slug, now);
      const profileId = Number(profileInfo.lastInsertRowid);

      this.writeSchedule(profileId, DEFAULT_SCHEDULE, now);
      return user.id;
    });

    const user = this.users.getByIdOrFail(userId);
    const profile = this.getProfileByUserId(userId)!;
    return {
      accessToken: this.jwt.sign({ sub: user.id, phone: user.phone }),
      user: toUserDto(user),
      slug: profile.slug,
      calendarUrl: this.calendarUrl(profile.slug),
    };
  }

  registerCurrent(userId: number, businessName?: string) {
    const existing = this.getProfileByUserId(userId);
    if (existing) {
      if (businessName?.trim()) {
        this.db.db
          .prepare('UPDATE admin_profiles SET business_name = ? WHERE user_id = ?')
          .run(businessName.trim(), userId);
      }
      const profile = this.getProfileByUserId(userId)!;
      const user = this.users.getByIdOrFail(userId);
      return {
        accessToken: this.jwt.sign({ sub: user.id, phone: user.phone }),
        user: toUserDto(user),
        slug: profile.slug,
        calendarUrl: this.calendarUrl(profile.slug),
      };
    }

    const now = new Date().toISOString();
    let slug = this.generateSlug();
    for (let attempt = 0; attempt < 5; attempt++) {
      if (!this.db.db.prepare('SELECT 1 FROM admin_profiles WHERE slug = ?').get(slug)) break;
      slug = this.generateSlug();
    }
    const profileInfo = this.db.db
      .prepare('INSERT INTO admin_profiles (user_id, business_name, slug, created_at) VALUES (?, ?, ?, ?)')
      .run(userId, businessName?.trim() || null, slug, now);
    const profileId = Number(profileInfo.lastInsertRowid);
    this.writeSchedule(profileId, DEFAULT_SCHEDULE, now);
    const user = this.users.getByIdOrFail(userId);
    const profile = this.getProfileByUserId(userId)!;
    return {
      accessToken: this.jwt.sign({ sub: user.id, phone: user.phone }),
      user: toUserDto(user),
      slug: profile.slug,
      calendarUrl: this.calendarUrl(profile.slug),
    };
  }

  getProfileByUserId(userId: number): AdminProfileRow | undefined {
    return this.db.db
      .prepare('SELECT * FROM admin_profiles WHERE user_id = ?')
      .get(userId) as AdminProfileRow | undefined;
  }

  getProfileBySlug(slug: string): AdminProfileRow {
    const profile = this.db.db
      .prepare('SELECT * FROM admin_profiles WHERE slug = ?')
      .get(slug) as AdminProfileRow | undefined;
    if (!profile) throw new NotFoundException('Календарь не найден');
    return profile;
  }

  getSchedule(adminProfileId: number): ScheduleDto {
    const row = this.db.db
      .prepare('SELECT * FROM schedules WHERE admin_profile_id = ?')
      .get(adminProfileId) as ScheduleRow | undefined;
    if (!row) throw new NotFoundException('Расписание не настроено');
    const days = this.db.db
      .prepare('SELECT * FROM schedule_days WHERE schedule_id = ? ORDER BY day_date')
      .all(row.id) as ScheduleDayRow[];
    return parseSchedule(row, days);
  }

  getMe(userId: number): AdminMeResponseDto {
    const user = this.users.getByIdOrFail(userId);
    const profile = this.getProfileByUserId(userId);
    if (!profile) throw new NotFoundException('Профиль администратора не найден');
    return {
      user: toUserDto(user),
      adminProfile: this.toProfileDto(profile),
      schedule: this.getSchedule(profile.id),
    };
  }

  async updateSchedule(userId: number, dto: UpdateScheduleDto): Promise<ScheduleDto> {
    this.validateSchedule(dto);
    const profile = this.getProfileByUserId(userId);
    if (!profile) throw new NotFoundException('Профиль администратора не найден');

    const affectedIds = this.db.transaction(() => {
      const confirmed = this.db.db
        .prepare(
          `${BOOKING_SELECT} WHERE b.admin_profile_id = ? AND b.status = 'confirmed'
           ORDER BY b.slot_date, b.start_time, b.id`,
        )
        .all(profile.id) as BookingJoinRow[];
      const removedBookings = confirmed.filter((row) => !this.isSlotInSchedule(dto, row));

      if (removedBookings.length > 0 && !dto.force) {
        const preview = removedBookings
          .slice(0, 5)
          .map((row) => `${row.slot_date} ${row.start_time}`)
          .join(', ');
        throw new ConflictException({
          message: `Нельзя удалить занятия, на которые записаны ученики (${removedBookings.length}): ${preview}${removedBookings.length > 5 ? ' и др.' : ''}. Подтвердите удаление с флагом force`,
          affectedBookings: removedBookings.map((row) => ({
            id: row.id,
            date: row.slot_date,
            startTime: row.start_time,
            clientPhone: row.client_phone,
          })),
        });
      }

      this.writeSchedule(profile.id, dto, new Date().toISOString());
      if (removedBookings.length > 0) {
        const now = new Date().toISOString();
        const cancel = this.db.db.prepare(
          `UPDATE bookings SET status = 'cancelled', cancelled_at = ?
           WHERE id = ? AND status = 'confirmed'`,
        );
        for (const row of removedBookings) cancel.run(now, row.id);
      }
      return removedBookings.map((row) => row.id);
    });

    // Отправляем отдельное событие на каждую отменённую бронь после коммита транзакции
    if (affectedIds.length) {
      const loadBooking = this.db.db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`);
      for (const id of affectedIds) {
        const row = loadBooking.get(id) as BookingJoinRow;
        await this.webhooks.deliver('booking.cancelled_by_admin', toBookingDto(row));
      }
    }
    return this.getSchedule(profile.id);
  }

  private isSlotInSchedule(dto: UpdateScheduleDto, row: BookingJoinRow): boolean {
    return dto.days.some(
      (day) =>
        day.date === row.slot_date &&
        row.start_time >= day.startTime &&
        row.end_time <= day.endTime,
    );
  }

  private validateSchedule(dto: UpdateScheduleDto): void {
    if (dto.format === 'group' && (!dto.maxParticipants || dto.maxParticipants < 1)) {
      throw new BadRequestException('Для группового формата укажите maxParticipants >= 1');
    }

    const seen = new Set<string>();
    for (const day of dto.days) {
      if (!isValidDate(day.date)) {
        throw new BadRequestException(`Некорректная дата: ${day.date} (ожидается YYYY-MM-DD)`);
      }
      if (seen.has(day.date)) {
        throw new BadRequestException(`Дата ${day.date} указана несколько раз`);
      }
      seen.add(day.date);

      if (!isTimeString(day.startTime) || !isTimeString(day.endTime)) {
        throw new BadRequestException(`Некорректное время для ${day.date} (ожидается HH:mm)`);
      }
      const start = timeToMinutes(day.startTime);
      const end = timeToMinutes(day.endTime);
      if (end <= start) {
        throw new BadRequestException(`Время окончания должно быть позже начала для ${day.date}`);
      }
      if ((end - start) % 60 !== 0) {
        throw new BadRequestException(`Рабочий интервал для ${day.date} должен быть кратен 60 минутам`);
      }
    }
    dto.days.sort((a, b) => a.date.localeCompare(b.date));
  }

  private writeSchedule(
    adminProfileId: number,
    dto: UpdateScheduleDto,
    now: string,
  ): void {
    const maxParticipants = dto.format === 'group' ? dto.maxParticipants ?? 1 : null;
    this.db.db
      .prepare(
        `INSERT INTO schedules (admin_profile_id, format, max_participants, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(admin_profile_id) DO UPDATE SET
           format = excluded.format,
           max_participants = excluded.max_participants,
           updated_at = excluded.updated_at`,
      )
      .run(adminProfileId, dto.format, maxParticipants, now);

    const scheduleId = (
      this.db.db
        .prepare('SELECT id FROM schedules WHERE admin_profile_id = ?')
        .get(adminProfileId) as { id: number }
    ).id;

    this.db.db.prepare('DELETE FROM schedule_days WHERE schedule_id = ?').run(scheduleId);
    const insertDay = this.db.db.prepare(
      'INSERT INTO schedule_days (schedule_id, day_date, start_time, end_time) VALUES (?, ?, ?, ?)',
    );
    for (const day of dto.days) {
      insertDay.run(scheduleId, day.date, day.startTime, day.endTime);
    }
  }

  private toProfileDto(row: AdminProfileRow): AdminProfileDto {
    return {
      id: row.id,
      businessName: row.business_name,
      slug: row.slug,
      calendarUrl: this.calendarUrl(row.slug),
      createdAt: row.created_at,
    };
  }

  getAdminBookings(userId: number, from?: string, to?: string): BookingDto[] {
    const profile = this.getProfileByUserId(userId);
    if (!profile) throw new NotFoundException('Профиль администратора не найден');
    const clauses = ['b.admin_profile_id = ?'];
    const params: unknown[] = [profile.id];
    if (from) {
      clauses.push('b.slot_date >= ?');
      params.push(from);
    }
    if (to) {
      clauses.push('b.slot_date <= ?');
      params.push(to);
    }
    const rows = this.db.db
      .prepare(`${BOOKING_SELECT} WHERE ${clauses.join(' AND ')} ORDER BY b.slot_date, b.start_time, b.id`)
      .all(...params) as BookingJoinRow[];
    return rows.map(toBookingDto);
  }
}
