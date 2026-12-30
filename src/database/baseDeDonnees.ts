import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'meditrack.db';
const SCHEMA_VERSION = 2;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Retourne l'instance SQLite unique de l'application. */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME);
  }
  return databasePromise;
}

/** Ouvre la base et crée les tables si nécessaire. À appeler au démarrage. */
export async function initDatabase(): Promise<void> {
  const db = await getDatabase();

  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = versionRow?.user_version ?? 0;
  if (currentVersion >= SCHEMA_VERSION) return;

  if (currentVersion === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS treatments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        dosage TEXT NOT NULL DEFAULT '',
        instructions TEXT,
        start_date TEXT NOT NULL,
        end_date TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        notification_ids TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS treatment_times (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        treatment_id INTEGER NOT NULL,
        time TEXT NOT NULL,
        FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE,
        UNIQUE (treatment_id, time)
      );

      CREATE TABLE IF NOT EXISTS intake_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        treatment_id INTEGER NOT NULL,
        scheduled_date TEXT NOT NULL,
        scheduled_time TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('taken', 'missed')),
        taken_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE,
        UNIQUE (treatment_id, scheduled_date, scheduled_time)
      );

      CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        doctor_name TEXT NOT NULL,
        specialty TEXT,
        location TEXT,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        notes TEXT,
        reminder_minutes INTEGER,
        notification_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS prescriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        doctor_name TEXT,
        date TEXT,
        image_uri TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_treatment_times_treatment
        ON treatment_times (treatment_id);
      CREATE INDEX IF NOT EXISTS idx_intake_logs_date
        ON intake_logs (scheduled_date);
      CREATE INDEX IF NOT EXISTS idx_intake_logs_treatment
        ON intake_logs (treatment_id);
      CREATE INDEX IF NOT EXISTS idx_appointments_date
        ON appointments (date, time);
    `);
  }

  // Version 2 : conserver les prises et figer leurs libellés.
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      ALTER TABLE treatments ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE treatments ADD COLUMN history_from TEXT NOT NULL DEFAULT '';
      ALTER TABLE intake_logs ADD COLUMN treatment_name TEXT NOT NULL DEFAULT '';
      ALTER TABLE intake_logs ADD COLUMN dosage TEXT NOT NULL DEFAULT '';
      UPDATE intake_logs SET
        treatment_name = (SELECT name FROM treatments WHERE id = intake_logs.treatment_id),
        dosage = (SELECT dosage FROM treatments WHERE id = intake_logs.treatment_id);
      UPDATE treatments SET history_from = date('now', 'localtime');
      PRAGMA user_version = 2;
    `);
  });
}
