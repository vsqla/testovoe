import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { normalizePhone } from '../common/phone';
import { UserDto } from '../common/dto/user.dto';

export interface UserRow {
  id: number;
  first_name: string;
  last_name: string;
  phone: string;
  created_at: string;
}

export function toUserDto(row: UserRow): UserDto {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    createdAt: row.created_at,
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  findByPhone(rawPhone: string): UserRow | undefined {
    const phone = normalizePhone(rawPhone);
    return this.db.db
      .prepare('SELECT * FROM users WHERE phone = ?')
      .get(phone) as UserRow | undefined;
  }

  findById(id: number): UserRow | undefined {
    return this.db.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
  }

  findAll(): UserRow[] {
    return this.db.db
      .prepare('SELECT * FROM users ORDER BY id DESC')
      .all() as UserRow[];
  }

  hasAdminProfile(userId: number): boolean {
    return !!this.db.db
      .prepare('SELECT 1 FROM admin_profiles WHERE user_id = ?')
      .get(userId);
  }

  remove(id: number): void {
    this.getByIdOrFail(id);
    this.db.transaction(() => {
      const adminIds = (
        this.db.db
          .prepare('SELECT id FROM admin_profiles WHERE user_id = ?')
          .all(id) as Array<{ id: number }>
      ).map((row) => row.id);

      const bookingIds = (adminIds.length
        ? this.db.db
            .prepare(
              `SELECT id FROM bookings WHERE client_id = ?
               OR admin_profile_id IN (${adminIds.map(() => '?').join(', ')})`,
            )
            .all(id, ...adminIds)
        : this.db.db.prepare('SELECT id FROM bookings WHERE client_id = ?').all(id)
      ) as Array<{ id: number }>;

      const deleteDeliveries = this.db.db.prepare(
        'DELETE FROM webhook_deliveries WHERE booking_id = ?',
      );
      for (const booking of bookingIds) deleteDeliveries.run(booking.id);

      if (adminIds.length) {
        const deleteBookings = this.db.db.prepare(
          `DELETE FROM bookings WHERE client_id = ?
           OR admin_profile_id IN (${adminIds.map(() => '?').join(', ')})`,
        );
        deleteBookings.run(id, ...adminIds);
        const deleteSchedules = this.db.db.prepare(
          `DELETE FROM schedules WHERE admin_profile_id IN (${adminIds.map(() => '?').join(', ')})`,
        );
        deleteSchedules.run(...adminIds);
        this.db.db.prepare('DELETE FROM admin_profiles WHERE user_id = ?').run(id);
      } else {
        this.db.db.prepare('DELETE FROM bookings WHERE client_id = ?').run(id);
      }

      this.db.db.prepare('DELETE FROM users WHERE id = ?').run(id);
    });
  }

  getByIdOrFail(id: number): UserRow {
    const user = this.findById(id);
    if (!user) throw new NotFoundException('Пользователь не найден');
    return user;
  }

  updateProfile(userId: number, firstName: string, lastName: string): UserRow {
    this.db.db
      .prepare('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?')
      .run(firstName.trim(), lastName.trim(), userId);
    return this.getByIdOrFail(userId);
  }

  create(phone: string, firstName: string, lastName: string): UserRow {
    const normalized = normalizePhone(phone);
    const now = new Date().toISOString();
    const info = this.db.db
      .prepare(
        'INSERT INTO users (first_name, last_name, phone, created_at) VALUES (?, ?, ?, ?)',
      )
      .run(firstName.trim(), lastName.trim(), normalized, now);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  /** Создаёт клиента при первом входе/записи или обновляет имя и фамилию. */
  ensureClient(rawPhone: string, firstName?: string, lastName?: string): UserRow {
    const phone = normalizePhone(rawPhone);
    const existing = this.findByPhone(phone);
    if (existing) {
      const newFirst = firstName?.trim() || existing.first_name;
      const newLast = lastName?.trim() || existing.last_name;
      if (newFirst !== existing.first_name || newLast !== existing.last_name) {
        this.db.db
          .prepare('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?')
          .run(newFirst, newLast, existing.id);
        return this.findById(existing.id)!;
      }
      return existing;
    }
    return this.create(
      phone,
      firstName?.trim() || 'Клиент',
      lastName?.trim() || '',
    );
  }
}
