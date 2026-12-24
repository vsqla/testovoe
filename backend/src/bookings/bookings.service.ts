import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UsersService } from '../users/users.service';
import { AdminService } from '../admin/admin.service';
import { SlotsService } from '../slots/slots.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { normalizePhone } from '../common/phone';
import { capacityOf } from '../common/schedule';
import { slotEnd } from '../common/time';
import { BOOKING_SELECT, BookingJoinRow, toBookingDto } from '../common/booking-row';
import { BookingDto } from '../common/dto/booking.dto';
import { JwtPayload } from '../common/current-user.decorator';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly admin: AdminService,
    private readonly slots: SlotsService,
    private readonly webhooks: WebhooksService,
  ) {}

  async create(user: JwtPayload, dto: CreateBookingDto): Promise<BookingDto> {
    const phone = normalizePhone(dto.phone);
    if (phone !== user.phone) {
      throw new ForbiddenException('Необходимо подтвердить номер телефона, указанный при записи');
    }

    const profile = this.admin.getProfileBySlug(dto.slug);
    const schedule = this.admin.getSchedule(profile.id);
    this.slots.assertValidSlot(schedule, dto.date, dto.startTime);
    const capacity = capacityOf(schedule);

    const bookingId = this.db.transaction(() => {
      const client = this.users.ensureClient(phone, dto.firstName, dto.lastName);

      const row = this.db.db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM bookings
           WHERE admin_profile_id = ? AND slot_date = ? AND start_time = ? AND status = 'confirmed'`,
        )
        .get(profile.id, dto.date, dto.startTime) as { cnt: number };

      if (row.cnt >= capacity) {
        throw new ConflictException('Слот уже занят, выберите другое время');
      }

      try {
        const info = this.db.db
          .prepare(
            `INSERT INTO bookings
             (admin_profile_id, client_id, slot_date, start_time, end_time, format, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
          )
          .run(
            profile.id,
            client.id,
            dto.date,
            dto.startTime,
            slotEnd(dto.startTime),
            schedule.format,
            new Date().toISOString(),
          );
        return Number(info.lastInsertRowid);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) {
          throw new ConflictException('Слот уже занят или вы уже записаны на это время');
        }
        throw error;
      }
    });

    const booking = this.getOneOrFail(bookingId);
    await this.webhooks.deliver('booking.created', booking);
    return booking;
  }

  async cancel(user: JwtPayload, id: number): Promise<BookingDto> {
    const existing = this.getOneOrFail(id);
    if (existing.clientId !== user.sub) {
      throw new ForbiddenException('Можно отменить только свою запись');
    }
    if (existing.status === 'cancelled') return existing;

    this.db.db
      .prepare(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = ?
         WHERE id = ? AND status = 'confirmed'`,
      )
      .run(new Date().toISOString(), id);

    const booking = this.getOneOrFail(id);
    await this.webhooks.deliver('booking.cancelled', booking);
    return booking;
  }

  findByClient(clientId: number): BookingDto[] {
    const rows = this.db.db
      .prepare(`${BOOKING_SELECT} WHERE b.client_id = ? ORDER BY b.slot_date DESC, b.start_time DESC, b.id DESC`)
      .all(clientId) as BookingJoinRow[];
    return rows.map(toBookingDto);
  }

  private getOneOrFail(id: number): BookingDto {
    const row = this.db.db
      .prepare(`${BOOKING_SELECT} WHERE b.id = ?`)
      .get(id) as BookingJoinRow | undefined;
    if (!row) throw new NotFoundException('Запись не найдена');
    return toBookingDto(row);
  }
}
