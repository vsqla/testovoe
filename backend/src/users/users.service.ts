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
