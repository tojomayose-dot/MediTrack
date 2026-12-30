import { getDatabase } from './baseDeDonnees';
import { getAllTreatments, getTreatmentsForDate } from './traitementRepo';
import type { IntakeLog, IntakeLogStatus, ScheduledIntake } from '../types/modeles';
import { todayKey } from '../utils/utilitairesDate';
import { enregistrerPrisesPassees } from './historiquePrises';

interface IntakeLogRow {
  treatment_id: number;
  scheduled_time: string;
  treatment_name: string;
  dosage: string;
  status: IntakeLogStatus;
  taken_at: string | null;
}

interface HistoryRow {
  id: number;
  treatment_id: number;
  treatment_name: string;
  dosage: string;
  scheduled_date: string;
  scheduled_time: string;
  status: IntakeLogStatus;
  taken_at: string | null;
  created_at: string;
}

/** Construit la liste des prises prévues pour une date, avec leur statut. */
export async function getIntakesForDate(date: string): Promise<ScheduledIntake[]> {
  const db = await getDatabase();
  const treatments = await getTreatmentsForDate(date);
  if (treatments.length === 0) return [];

  const logs = await db.getAllAsync<IntakeLogRow>(
    `SELECT treatment_id, scheduled_time, status, taken_at, treatment_name, dosage
     FROM intake_logs
     WHERE scheduled_date = ?`,
    [date]
  );

  const logMap = new Map<string, IntakeLogRow>();
  for (const log of logs) {
    logMap.set(`${log.treatment_id}|${log.scheduled_time}`, log);
  }

  const intakes: ScheduledIntake[] = [];
  for (const treatment of treatments) {
    for (const time of treatment.times) {
      const log = logMap.get(`${treatment.id}|${time}`);
      intakes.push({
        key: `${treatment.id}|${date}|${time}`,
        treatmentId: treatment.id,
        treatmentName: log?.treatment_name ?? treatment.name,
        dosage: log?.dosage ?? treatment.dosage,
        instructions: treatment.instructions,
        scheduledDate: date,
        scheduledTime: time,
        status: log?.status ?? 'pending',
        takenAt: log?.taken_at ?? null,
      });
    }
  }

  return intakes.sort(
    (a, b) =>
      a.scheduledTime.localeCompare(b.scheduledTime) ||
      a.treatmentName.localeCompare(b.treatmentName)
  );
}

/** Enregistre (ou met à jour) une prise comme "taken" ou "missed". */
export async function markIntake(
  treatmentId: number,
  date: string,
  time: string,
  status: IntakeLogStatus
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO intake_logs
      (treatment_id, scheduled_date, scheduled_time, status, taken_at, created_at,
       treatment_name, dosage)
     SELECT id, ?, ?, ?, ?, ?, name, dosage FROM treatments
     WHERE id = ? AND deleted = 0 AND active = 1
     ON CONFLICT (treatment_id, scheduled_date, scheduled_time)
     DO UPDATE SET
       status = excluded.status,
       taken_at = excluded.taken_at`,
    [date, time, status, status === 'taken' ? now : null, now, treatmentId]
  );
}

export async function markIntakeTaken(
  treatmentId: number,
  date: string,
  time: string
): Promise<void> {
  await markIntake(treatmentId, date, time, 'taken');
}

export async function markIntakeMissed(
  treatmentId: number,
  date: string,
  time: string
): Promise<void> {
  await markIntake(treatmentId, date, time, 'missed');
}

/** Supprime le log d'une prise (remet la prise en attente). */
export async function clearIntakeLog(
  treatmentId: number,
  date: string,
  time: string
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `DELETE FROM intake_logs
     WHERE treatment_id = ? AND scheduled_date = ? AND scheduled_time = ?`,
    [treatmentId, date, time]
  );
}

/** Historique complet des prises, de la plus récente à la plus ancienne. */
export async function getIntakeHistory(): Promise<IntakeLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<HistoryRow>(
    `SELECT l.id,
            l.treatment_id,
            l.treatment_name,
            l.dosage,
            l.scheduled_date,
            l.scheduled_time,
            l.status,
            l.taken_at,
            l.created_at
     FROM intake_logs l
     ORDER BY l.scheduled_date DESC, l.scheduled_time DESC, l.treatment_name COLLATE NOCASE ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    treatmentId: row.treatment_id,
    treatmentName: row.treatment_name,
    dosage: row.dosage,
    scheduledDate: row.scheduled_date,
    scheduledTime: row.scheduled_time,
    status: row.status,
    takenAt: row.taken_at,
    createdAt: row.created_at,
  }));
}

/**
 * Marque automatiquement comme "manquées" les prises passées (jusqu'à hier)
 * qui n'ont aucun log, sur les `lookbackDays` derniers jours.
 */
export async function syncMissedIntakes(
  referenceDate: string = todayKey(),
  lookbackDays = 30
): Promise<void> {
  const db = await getDatabase();
  const treatments = await getAllTreatments();
  for (const treatment of treatments) {
    await enregistrerPrisesPassees(db, treatment, referenceDate, lookbackDays);
  }
}
