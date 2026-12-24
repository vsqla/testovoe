import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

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

    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');
    this.db.exec(schema);
  }

  /** Атомарная транзакция с немедленной блокировкой записи (защита от перебронирования). */
  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn).immediate();
  }

  onModuleDestroy(): void {
    this.db.close();
  }
}
