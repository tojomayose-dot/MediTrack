import type { SQLiteDatabase } from 'expo-sqlite';
import type { Treatment } from '../types/modeles';
import { addDaysToKey } from '../utils/utilitairesDate';

/** Matérialise les prises non renseignées jusqu'à hier, avec les valeurs connues. */
export async function enregistrerPrisesPassees(
  db: SQLiteDatabase,
  treatment: Treatment,
  referenceDate: string,
  lookbackDays = 30
): Promise<void> {
  if (!treatment.active || treatment.times.length === 0) return;
  const oldest = addDaysToKey(referenceDate, -lookbackDays);
  const yesterday = addDaysToKey(referenceDate, -1);
  const start = [oldest, treatment.startDate, treatment.historyFrom].sort()[2];
  const end = treatment.endDate && treatment.endDate < yesterday
    ? treatment.endDate : yesterday;
  if (start > end) return;
  const now = new Date().toISOString();
  for (let date = start; date <= end; date = addDaysToKey(date, 1)) {
    for (const time of treatment.times) {
      await db.runAsync(
        `INSERT OR IGNORE INTO intake_logs
          (treatment_id, scheduled_date, scheduled_time, status, taken_at, created_at,
           treatment_name, dosage)
         VALUES (?, ?, ?, 'missed', NULL, ?, ?, ?)`,
        [treatment.id, date, time, now, treatment.name, treatment.dosage]
      );
    }
  }
}
