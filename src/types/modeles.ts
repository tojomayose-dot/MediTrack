export type IntakeStatus = 'pending' | 'taken' | 'missed';
export type IntakeLogStatus = 'taken' | 'missed';

export interface Treatment {
  id: number;
  name: string;
  dosage: string;
  instructions: string | null;
  /** Date au format YYYY-MM-DD */
  startDate: string;
  /** Date au format YYYY-MM-DD, null si traitement sans fin */
  endDate: string | null;
  active: boolean;
  /** Horaires quotidiens triés au format HH:MM */
  times: string[];
  /** Identifiants des notifications locales programmées */
  notificationIds: string[];
  createdAt: string;
  /** Premier jour suivi avec la configuration actuelle. */
  historyFrom: string;
}

export interface TreatmentInput {
  name: string;
  dosage: string;
  instructions?: string | null;
  startDate: string;
  endDate?: string | null;
  active?: boolean;
  times: string[];
}

export interface IntakeLog {
  id: number;
  treatmentId: number;
  treatmentName: string;
  dosage: string;
  /** Date prévue au format YYYY-MM-DD */
  scheduledDate: string;
  /** Heure prévue au format HH:MM */
  scheduledTime: string;
  status: IntakeLogStatus;
  /** Date ISO de la prise effective (si status = taken) */
  takenAt: string | null;
  createdAt: string;
}

export interface ScheduledIntake {
  key: string;
  treatmentId: number;
  treatmentName: string;
  dosage: string;
  instructions: string | null;
  scheduledDate: string;
  scheduledTime: string;
  status: IntakeStatus;
  takenAt: string | null;
}

export interface Appointment {
  id: number;
  doctorName: string;
  specialty: string | null;
  location: string | null;
  /** Date au format YYYY-MM-DD */
  date: string;
  /** Heure au format HH:MM */
  time: string;
  notes: string | null;
  /** Délai de rappel en minutes avant le rendez-vous, null = aucun rappel */
  reminderMinutes: number | null;
  notificationId: string | null;
  createdAt: string;
}

export type AppointmentInput = Omit<Appointment, 'id' | 'notificationId' | 'createdAt'>;

export interface Prescription {
  id: number;
  title: string;
  doctorName: string | null;
  /** Date au format YYYY-MM-DD */
  date: string | null;
  /** URI locale de l'image sauvegardée dans le dossier documents de l'app */
  imageUri: string;
  notes: string | null;
  createdAt: string;
}

export type PrescriptionInput = Omit<Prescription, 'id' | 'createdAt'>;
