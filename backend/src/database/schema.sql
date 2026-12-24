CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
  business_name TEXT,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

-- Общие настройки расписания: формат и вместимость слота.
-- Рабочие даты и часы хранятся отдельно в schedule_days.
CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_profile_id INTEGER NOT NULL UNIQUE REFERENCES admin_profiles(id),
  format TEXT NOT NULL CHECK (format IN ('individual', 'group')),
  max_participants INTEGER,
  updated_at TEXT NOT NULL
);

-- Календарные рабочие дни: каждая дата со своими часами.
-- Дата, отсутствующая в этой таблице, считается выходной.
CREATE TABLE IF NOT EXISTS schedule_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  day_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  UNIQUE (schedule_id, day_date)
);

CREATE INDEX IF NOT EXISTS idx_schedule_days_date
  ON schedule_days(schedule_id, day_date);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_profile_id INTEGER NOT NULL REFERENCES admin_profiles(id),
  client_id INTEGER NOT NULL REFERENCES users(id),
  slot_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('individual', 'group')),
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
  created_at TEXT NOT NULL,
  cancelled_at TEXT
);

-- Индивидуальный формат: не более одной активной записи на слот
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_individual
  ON bookings(admin_profile_id, slot_date, start_time)
  WHERE status = 'confirmed' AND format = 'individual';

-- Клиент не может занимать два слота в одно время у разных администраторов
CREATE UNIQUE INDEX IF NOT EXISTS uq_client_slot
  ON bookings(client_id, slot_date, start_time)
  WHERE status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_admin_date
  ON bookings(admin_profile_id, slot_date, status);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id),
  event TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL
);
