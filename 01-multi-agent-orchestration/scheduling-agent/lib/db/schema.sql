CREATE TABLE IF NOT EXISTS employees (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('regular', 'on-call')),
  key_holder  BOOLEAN NOT NULL DEFAULT FALSE,
  max_shifts  INTEGER NOT NULL CHECK (max_shifts BETWEEN 0 AND 7)
);

CREATE TABLE IF NOT EXISTS standing_rules (
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  shifts      TEXT[]          -- NULL means the whole day
);

CREATE TABLE IF NOT EXISTS holidays (
  date        DATE PRIMARY KEY,
  name        TEXT NOT NULL,
  shifts      TEXT[] NOT NULL -- an empty list means closed
);

CREATE TABLE IF NOT EXISTS time_off (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  from_date    DATE NOT NULL,
  to_date      DATE NOT NULL CHECK (to_date >= from_date),
  reason       TEXT
);

CREATE TABLE IF NOT EXISTS sick_calls (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id),
  date         DATE NOT NULL,
  shift        TEXT CHECK (shift IN ('opening', 'mid', 'closing')),
  reason       TEXT,
  recorded_at  TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS requests (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id),
  kind         TEXT NOT NULL CHECK (kind IN ('pto', 'sick')),
  from_date    DATE NOT NULL,
  to_date      DATE NOT NULL CHECK (to_date >= from_date),
  note         TEXT,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected'))
);

CREATE TABLE IF NOT EXISTS schedules (
  week_start  DATE PRIMARY KEY CHECK (EXTRACT(DOW FROM week_start) = 0),
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published'))
);

CREATE TABLE IF NOT EXISTS assignments (
  date         DATE NOT NULL,
  shift        TEXT NOT NULL CHECK (shift IN ('opening', 'mid', 'closing')),
  employee_id  TEXT NOT NULL REFERENCES employees(id),
  covered_for  TEXT REFERENCES employees(id),
  PRIMARY KEY (date, shift)
);

CREATE TABLE IF NOT EXISTS manager_sessions (
  token_hash  TEXT PRIMARY KEY,
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  attempted_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
