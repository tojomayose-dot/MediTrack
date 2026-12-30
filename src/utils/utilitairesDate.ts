const DAY_NAMES = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];

const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Retourne la date locale au format YYYY-MM-DD. */
export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

/** Transforme une clé YYYY-MM-DD en Date locale (minuit), ou null si invalide. */
export function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isValidDateKey(key: string): boolean {
  return parseDateKey(key) !== null;
}

export function isValidTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

/**
 * Normalise une saisie d'horaire ("8h", "8:5", "08h30", "0830") en "HH:MM".
 * Retourne null si la saisie est invalide.
 */
export function normalizeTime(input: string): string | null {
  const cleaned = input.trim().toLowerCase().replace(/h/g, ':').replace(/\./g, ':');
  if (!cleaned) return null;
  const match = /^(\d{1,2})(?::(\d{1,2})?)?$/.exec(cleaned) ?? /^(\d{1,2})(\d{2})$/.exec(cleaned);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = match[2] !== undefined ? Number(match[2]) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Accepte "JJ/MM/AAAA", "JJ-MM-AAAA", "J/M/AA" ou "AAAA-MM-JJ" et retourne
 * la clé YYYY-MM-DD, ou null si la date est invalide.
 */
export function parseDateInput(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (iso) {
    const key = `${iso[1]}-${pad2(Number(iso[2]))}-${pad2(Number(iso[3]))}`;
    return isValidDateKey(key) ? key : null;
  }

  const fr = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(value);
  if (!fr) return null;
  let year = Number(fr[3]);
  if (year < 100) year += 2000;
  const key = `${year}-${pad2(Number(fr[2]))}-${pad2(Number(fr[1]))}`;
  return isValidDateKey(key) ? key : null;
}

/** Formate une clé YYYY-MM-DD en JJ/MM/AAAA pour les champs de formulaire. */
export function formatDateInput(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addDaysToKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey) ?? new Date();
  return toDateKey(addDays(date, days));
}

export function compareDateKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Ex : "lundi 29 décembre 2026" */
export function formatDateLong(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  return `${DAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** Ex : "Lundi 29 décembre 2026" */
export function formatDateLongCapitalized(dateKey: string): string {
  return capitalize(formatDateLong(dateKey));
}

/** Ex : "29 déc. 2026" */
export function formatDateMedium(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** Ex : "29/12/2026" */
export function formatDateShort(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Ex : { day: "29", month: "déc." } pour les blocs date des cartes. */
export function formatDateParts(dateKey: string): { day: string; month: string } {
  const date = parseDateKey(dateKey);
  if (!date) return { day: '--', month: '' };
  return { day: String(date.getDate()), month: MONTH_SHORT[date.getMonth()] };
}

/** Retourne "Aujourd'hui", "Demain", "Hier" ou null. */
export function getRelativeDayLabel(dateKey: string): string | null {
  const target = parseDateKey(dateKey);
  const today = parseDateKey(todayKey());
  if (!target || !today) return null;
  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Demain';
  if (diff === -1) return 'Hier';
  return null;
}

/** Ex : "lundi 29 décembre 2026 à 08:30" */
export function formatDateTime(dateKey: string, time: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return `${dateKey} à ${time}`;
  return `${formatDateLong(dateKey)} à ${time}`;
}

/** Combine une date YYYY-MM-DD et une heure HH:MM en Date locale. */
export function combineDateAndTime(dateKey: string, time: string): Date | null {
  const date = parseDateKey(dateKey);
  const normalized = normalizeTime(time);
  if (!date || !normalized) return null;
  const [hours, minutes] = normalized.split(':').map(Number);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0
  );
}

/** Heure courante au format HH:MM. */
export function nowTimeKey(date: Date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Formate un Date ou une chaîne ISO en HH:MM local. */
export function formatClockTime(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

export function formatReminderOffset(minutes: number): string {
  if (minutes >= 1440 && minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `${days} jour${days > 1 ? 's' : ''} avant`;
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    return `${minutes / 60} h avant`;
  }
  return `${minutes} min avant`;
}
