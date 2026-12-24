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
import { parseSchedule, ScheduleRow } from '../common/schedule';
import { isTimeString, timeToMinutes } from '../common/time';
import { BOOKING_SELECT, BookingJoinRow, toBookingDto } from '../common/booking-row';
import { BookingDto } from '../common/dto/booking.dto';
import { ScheduleDto } from '../common/dto/schedule.dto';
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
  workingDays: [1, 2, 3, 4, 5],
  startTime: '09:00',
  endTime: '18:00',
  format: 'individual',
};

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  calendarUrl(slug: string): string {
    const base = (process.env.APP_BASE_URL || 'http://localhost:9000').replace(/\/$/, '');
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
    return parseSchedule(row);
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

  updateSchedule(userId: number, dto: UpdateScheduleDto): ScheduleDto {
    this.validateSchedule(dto);
    const profile = this.getProfileByUserId(userId);
    if (!profile) throw new NotFoundException('Профиль администратора не найден');

    this.db.transaction(() => {
      this.writeSchedule(profile.id, dto, new Date().toISOString());
    });
    return this.getSchedule(profile.id);
  }

  private validateSchedule(dto: UpdateScheduleDto): void {
    const days = Array.from(new Set(dto.workingDays)).sort((a, b) => a - b);
    dto.workingDays = days;
    if (!isTimeString(dto.startTime) || !isTimeString(dto.endTime)) {
      throw new BadRequestException('Некорректный формат времени (ожидается HH:mm)');
    }
    const start = timeToMinutes(dto.startTime);
    const end = timeToMinutes(dto.endTime);
    if (end <= start) {
      throw new BadRequestException('Время окончания должно быть позже времени начала');
    }
    if ((end - start) % 60 !== 0) {
      throw new BadRequestException('Рабочий интервал должен быть кратен 60 минутам');
    }
    if (dto.format === 'group' && (!dto.maxParticipants || dto.maxParticipants < 1)) {
      throw new BadRequestException('Для группового формата укажите maxParticipants >= 1');
    }
  }

  private writeSchedule(
    adminProfileId: number,
    dto: UpdateScheduleDto,
    now: string,
  ): void {
    const maxParticipants = dto.format === 'group' ? dto.maxParticipants ?? 1 : null;
    this.db.db
      .prepare(
        `INSERT INTO schedules (admin_profile_id, working_days, start_time, end_time, format, max_participants, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(admin_profile_id) DO UPDATE SET
           working_days = excluded.working_days,
           start_time = excluded.start_time,
           end_time = excluded.end_time,
           format = excluded.format,
           max_participants = excluded.max_participants,
           updated_at = excluded.updated_at`,
      )
      .run(
        adminProfileId,
        JSON.stringify(dto.workingDays),
        dto.startTime,
        dto.endTime,
        dto.format,
        maxParticipants,
        now,
      );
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
