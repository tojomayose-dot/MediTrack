import { validateAppointment } from '../utils/validationFormulaires';
import { getDatabase } from './baseDeDonnees';
import type { Appointment, AppointmentInput } from '../types/modeles';
import { nowTimeKey, todayKey } from '../utils/utilitairesDate';

interface AppointmentRow {
  id: number;
  doctor_name: string;
  specialty: string | null;
  location: string | null;
  date: string;
  time: string;
  notes: string | null;
  reminder_minutes: number | null;
  notification_id: string | null;
  created_at: string;
}

function mapAppointment(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    doctorName: row.doctor_name,
    specialty: row.specialty,
    location: row.location,
    date: row.date,
    time: row.time,
    notes: row.notes,
    reminderMinutes: row.reminder_minutes,
    notificationId: row.notification_id,
    createdAt: row.created_at,
  };
}

export async function getAllAppointments(): Promise<Appointment[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AppointmentRow>(
    'SELECT * FROM appointments ORDER BY date ASC, time ASC, id ASC'
  );
  return rows.map(mapAppointment);
}

export async function getAppointmentById(id: number): Promise<Appointment | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AppointmentRow>(
    'SELECT * FROM appointments WHERE id = ?',
    [id]
  );
  return row ? mapAppointment(row) : null;
}

/** Retourne les prochains rendez-vous à partir de maintenant. */
export async function getUpcomingAppointments(limit = 3): Promise<Appointment[]> {
  const db = await getDatabase();
  const today = todayKey();
  const time = nowTimeKey();
  const rows = await db.getAllAsync<AppointmentRow>(
    `SELECT * FROM appointments
     WHERE date > ? OR (date = ? AND time >= ?)
     ORDER BY date ASC, time ASC
     LIMIT ?`,
    [today, today, time, limit]
  );
  return rows.map(mapAppointment);
}

export async function createAppointment(input: AppointmentInput): Promise<Appointment> {
  validateAppointment(input);
  const db = await getDatabase();
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO appointments
      (doctor_name, specialty, location, date, time, notes, reminder_minutes, notification_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    [
      input.doctorName.trim(),
      input.specialty?.trim() || null,
      input.location?.trim() || null,
      input.date,
      input.time,
      input.notes?.trim() || null,
      input.reminderMinutes,
      createdAt,
    ]
  );
  const created = await getAppointmentById(result.lastInsertRowId);
  if (!created) throw new Error('Impossible de créer le rendez-vous');
  return created;
}

export async function updateAppointment(
  id: number,
  input: AppointmentInput
): Promise<Appointment | null> {
  validateAppointment(input);
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE appointments
     SET doctor_name = ?, specialty = ?, location = ?, date = ?, time = ?, notes = ?, reminder_minutes = ?
     WHERE id = ?`,
    [
      input.doctorName.trim(),
      input.specialty?.trim() || null,
      input.location?.trim() || null,
      input.date,
      input.time,
      input.notes?.trim() || null,
      input.reminderMinutes,
      id,
    ]
  );
  if (result.changes === 0) return null;
  return getAppointmentById(id);
}

export async function setAppointmentNotificationId(
  id: number,
  notificationId: string | null
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE appointments SET notification_id = ? WHERE id = ?', [
    notificationId,
    id,
  ]);
}

export async function deleteAppointment(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM appointments WHERE id = ?', [id]);
}
