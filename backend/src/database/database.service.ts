import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { addDays, isoWeekday, todayDate } from '../common/time';

interface LegacyScheduleRow {
  id: number;
  admin_profile_id: number;
  working_days: string;
  start_time: string;
  end_time: string;
  format: 'individual' | 'group';
  max_participants: number | null;
  updated_at: string;
}

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly db: Database.Database;

  constructor() {
    const dbPath =
      process.env.DB_PATH || join(__dirname, '..', '..', 'data', 'app.sqlite');
    mkdirSync(dirname(dbPath), { recursive: true });

    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('busy_timeout = 5000');

    const hasLegacySchedule = this.hasLegacyScheduleTable();
    if (hasLegacySchedule) {
      this.db.exec('ALTER TABLE schedules RENAME TO schedules_legacy');
    }

    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');
    this.db.exec(schema);

    if (hasLegacySchedule) {
      this.migrateLegacySchedules();
    }
  }

  /** Атомарная транзакция с немедленной блокировкой записи (защита от перебронирования). */
  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn).immediate();
  }

  onModuleDestroy(): void {
    this.db.close();
  }

  private hasLegacyScheduleTable(): boolean {
    const cols = this.db.prepare('PRAGMA table_info(schedules)').all() as Array<{ name: string }>;
    return cols.some((c) => c.name === 'working_days');
  }

  /** Перенос старого недельного расписания в конкретные календарные даты на 90 дней вперёд. */
  private migrateLegacySchedules(): void {
    const legacy = this.db
      .prepare('SELECT * FROM schedules_legacy')
      .all() as LegacyScheduleRow[];

    const insertSchedule = this.db.prepare(
      `INSERT INTO schedules (id, admin_profile_id, format, max_participants, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    );
    const insertDay = this.db.prepare(
      `INSERT INTO schedule_days (schedule_id, day_date, start_time, end_time)
       VALUES (?, ?, ?, ?)`,
    );

    this.db.transaction(() => {
      const today = todayDate();
      for (const row of legacy) {
        insertSchedule.run(
          row.id,
          row.admin_profile_id,
          row.format,
          row.max_participants,
          row.updated_at,
        );
        const days = JSON.parse(row.working_days) as number[];
        for (let i = 0; i < 90; i++) {
          const date = addDays(today, i);
          if (days.includes(isoWeekday(date))) {
            insertDay.run(row.id, date, row.start_time, row.end_time);
          }
        }
      }
      this.db.exec('DROP TABLE schedules_legacy');
    })();
  }
}
