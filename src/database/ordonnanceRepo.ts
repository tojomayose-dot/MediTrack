import { validatePrescription } from '../utils/validationFormulaires';
import { getDatabase } from './baseDeDonnees';
import type { Prescription, PrescriptionInput } from '../types/modeles';

interface PrescriptionRow {
  id: number;
  title: string;
  doctor_name: string | null;
  date: string | null;
  image_uri: string;
  notes: string | null;
  created_at: string;
}

function mapPrescription(row: PrescriptionRow): Prescription {
  return {
    id: row.id,
    title: row.title,
    doctorName: row.doctor_name,
    date: row.date,
    imageUri: row.image_uri,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export async function getAllPrescriptions(): Promise<Prescription[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PrescriptionRow>(
    `SELECT * FROM prescriptions
     ORDER BY COALESCE(date, substr(created_at, 1, 10)) DESC, id DESC`
  );
  return rows.map(mapPrescription);
}

export async function getPrescriptionById(id: number): Promise<Prescription | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PrescriptionRow>(
    'SELECT * FROM prescriptions WHERE id = ?',
    [id]
  );
  return row ? mapPrescription(row) : null;
}

export async function createPrescription(input: PrescriptionInput): Promise<Prescription> {
  validatePrescription(input);
  const db = await getDatabase();
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO prescriptions (title, doctor_name, date, image_uri, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      input.title.trim(),
      input.doctorName?.trim() || null,
      input.date || null,
      input.imageUri,
      input.notes?.trim() || null,
      createdAt,
    ]
  );
  const created = await getPrescriptionById(result.lastInsertRowId);
  if (!created) throw new Error("Impossible d'enregistrer l'ordonnance");
  return created;
}

export async function updatePrescription(
  id: number,
  input: PrescriptionInput
): Promise<Prescription | null> {
  validatePrescription(input);
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE prescriptions
     SET title = ?, doctor_name = ?, date = ?, image_uri = ?, notes = ?
     WHERE id = ?`,
    [
      input.title.trim(),
      input.doctorName?.trim() || null,
      input.date || null,
      input.imageUri,
      input.notes?.trim() || null,
      id,
    ]
  );
  if (result.changes === 0) return null;
  return getPrescriptionById(id);
}

export async function deletePrescription(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM prescriptions WHERE id = ?', [id]);
}
