import { getDatabase } from './baseDeDonnees';
import type { Treatment, TreatmentInput } from '../types/modeles';

interface TreatmentRow {
  id: number;
  name: string;
  dosage: string;
  instructions: string | null;
  start_date: string;
  end_date: string | null;
  active: number;
  notification_ids: string;
  created_at: string;
}

function parseNotificationIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // JSON invalide : on ignore
  }
  return [];
}

function mapTreatment(row: TreatmentRow, times: string[]): Treatment {
  return {
    id: row.id,
    name: row.name,
    dosage: row.dosage,
    instructions: row.instructions,
    startDate: row.start_date,
    endDate: row.end_date,
    active: row.active === 1,
    times,
    notificationIds: parseNotificationIds(row.notification_ids),
    createdAt: row.created_at,
  };
}

function sanitizeTimes(times: string[]): string[] {
  return Array.from(new Set(times)).sort();
}

async function loadAllTimes(): Promise<Map<number, string[]>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ treatment_id: number; time: string }>(
    'SELECT treatment_id, time FROM treatment_times ORDER BY treatment_id ASC, time ASC'
  );
  const map = new Map<number, string[]>();
  for (const row of rows) {
    const list = map.get(row.treatment_id) ?? [];
    list.push(row.time);
    map.set(row.treatment_id, list);
  }
  return map;
}

export async function getAllTreatments(): Promise<Treatment[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TreatmentRow>(
    'SELECT * FROM treatments ORDER BY active DESC, name COLLATE NOCASE ASC'
  );
  const timesMap = await loadAllTimes();
  return rows.map((row) => mapTreatment(row, timesMap.get(row.id) ?? []));
}

export async function getTreatmentById(id: number): Promise<Treatment | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TreatmentRow>(
    'SELECT * FROM treatments WHERE id = ?',
    [id]
  );
  if (!row) return null;
  const timeRows = await db.getAllAsync<{ time: string }>(
    'SELECT time FROM treatment_times WHERE treatment_id = ? ORDER BY time ASC',
    [id]
  );
  return mapTreatment(
    row,
    timeRows.map((item) => item.time)
  );
}

/** Retourne les traitements actifs dont la période couvre la date donnée. */
export async function getTreatmentsForDate(date: string): Promise<Treatment[]> {
  const treatments = await getAllTreatments();
  return treatments.filter(
    (treatment) =>
      treatment.active &&
      treatment.startDate <= date &&
      (treatment.endDate === null || treatment.endDate >= date)
  );
}

export async function createTreatment(input: TreatmentInput): Promise<Treatment> {
  const db = await getDatabase();
  const times = sanitizeTimes(input.times);
  const createdAt = new Date().toISOString();
  const active = input.active ?? true;

  let insertedId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO treatments
        (name, dosage, instructions, start_date, end_date, active, notification_ids, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name.trim(),
        input.dosage.trim(),
        input.instructions?.trim() || null,
        input.startDate,
        input.endDate || null,
        active ? 1 : 0,
        '[]',
        createdAt,
      ]
    );
    insertedId = result.lastInsertRowId;
    for (const time of times) {
      await db.runAsync(
        'INSERT INTO treatment_times (treatment_id, time) VALUES (?, ?)',
        [insertedId, time]
      );
    }
  });

  const created = await getTreatmentById(insertedId);
  if (!created) throw new Error('Impossible de créer le traitement');
  return created;
}

export async function updateTreatment(
  id: number,
  input: TreatmentInput
): Promise<Treatment | null> {
  const db = await getDatabase();
  const existing = await getTreatmentById(id);
  if (!existing) return null;

  const times = sanitizeTimes(input.times);
  const active = input.active ?? existing.active;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE treatments
       SET name = ?, dosage = ?, instructions = ?, start_date = ?, end_date = ?, active = ?
       WHERE id = ?`,
      [
        input.name.trim(),
        input.dosage.trim(),
        input.instructions?.trim() || null,
        input.startDate,
        input.endDate || null,
        active ? 1 : 0,
        id,
      ]
    );
    await db.runAsync('DELETE FROM treatment_times WHERE treatment_id = ?', [id]);
    for (const time of times) {
      await db.runAsync(
        'INSERT INTO treatment_times (treatment_id, time) VALUES (?, ?)',
        [id, time]
      );
    }
  });

  return getTreatmentById(id);
}

export async function setTreatmentActive(id: number, active: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE treatments SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
}

export async function setTreatmentNotificationIds(
  id: number,
  notificationIds: string[]
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE treatments SET notification_ids = ? WHERE id = ?', [
    JSON.stringify(notificationIds),
    id,
  ]);
}

export async function deleteTreatment(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM treatments WHERE id = ?', [id]);
}
