import type { TreatmentInput, AppointmentInput, PrescriptionInput } from '../types/modeles';
import { isValidDateKey, isValidTime } from './utilitairesDate';

export function validateTreatment(input: TreatmentInput): void {
  if (!input.name.trim()) throw new Error('Le nom du médicament est obligatoire.');
  if (!isValidDateKey(input.startDate)) throw new Error('Date de début invalide.');
  if (input.endDate && (!isValidDateKey(input.endDate) || input.endDate < input.startDate)) {
    throw new Error('Date de fin invalide.');
  }
  if (!input.times.length || !input.times.every(isValidTime)) throw new Error('Horaires invalides.');
  if (new Set(input.times).size !== input.times.length) throw new Error('Horaires en double.');
}

export function validateAppointment(input: AppointmentInput): void {
  if (!input.doctorName.trim()) throw new Error('Le nom du médecin est obligatoire.');
  if (!isValidDateKey(input.date) || !isValidTime(input.time)) throw new Error('Date ou heure invalide.');
  if (input.reminderMinutes !== null && ![15, 30, 60, 1440].includes(input.reminderMinutes)) {
    throw new Error('Délai de rappel invalide.');
  }
}

export function validatePrescription(input: PrescriptionInput): void {
  if (!input.title.trim()) throw new Error('Le titre est obligatoire.');
  if (input.date && !isValidDateKey(input.date)) throw new Error('Date invalide.');
  if (!input.imageUri.trim()) throw new Error('Une image est obligatoire.');
}
