import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import { colors } from '../constants/theme';
import type { Appointment, Treatment } from '../types/modeles';
import {
  combineDateAndTime,
  formatDateMedium,
  todayKey,
  isValidTime,
} from '../utils/utilitairesDate';

import { calculerRappels } from '../utils/planificationRappels';

export const MEDICATION_CHANNEL_ID = 'medications';

/** Affiche les notifications même lorsque l'application est ouverte. */
export function configureNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

let androidChannelReady = false;

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android' || androidChannelReady) return;
  await Notifications.setNotificationChannelAsync(MEDICATION_CHANNEL_ID, {
    name: 'Rappels MediTrack',
    description: 'Rappels de prise de médicaments et de rendez-vous médicaux',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: colors.primary,
  });
  androidChannelReady = true;
}

type PermissionStatus = Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;

function isPermissionGranted(status: PermissionStatus): boolean {
  return (
    status.granted ||
    status.ios?.status === IosAuthorizationStatus.PROVISIONAL
  );
}

/** Crée le canal Android puis demande la permission d'envoyer des notifications. */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureAndroidChannel();
    const current = await Notifications.getPermissionsAsync();
    if (isPermissionGranted(current)) return true;
    if (!current.canAskAgain) return false;

    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    return isPermissionGranted(requested);
  } catch (error) {
    console.warn('[notifications] Erreur de permission :', error);
    return false;
  }
}

/** Initialisation au démarrage : canal Android + permission. */
export async function initializeNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureAndroidChannel();
  } catch (error) {
    console.warn('[notifications] Erreur de canal :', error);
  }
  return requestNotificationPermissions();
}

export async function cancelNotifications(identifiers: string[]): Promise<void> {
  if (Platform.OS === 'web' || identifiers.length === 0) return;
  await Promise.all(
    identifiers.map(async (identifier) => {
      try {
        await Notifications.cancelScheduledNotificationAsync(identifier);
      } catch (error) {
        console.warn('[notifications] Annulation impossible :', identifier, error);
      }
    })
  );
}

/**
 * Annule les rappels existants d'un traitement puis programme un rappel
 * quotidien pour chacun de ses horaires. Retourne les nouveaux identifiants.
 */
/**
 * Annule les anciens rappels et programme les nouveaux
 * en tenant compte de la période du traitement.
 */
export async function scheduleTreatmentReminders(
  treatment: Treatment
): Promise<string[]> {
  if (Platform.OS === 'web') return [];

  // Annulation des anciennes notifications.
  await cancelNotifications(treatment.notificationIds);

  if (!treatment.active) return [];

  const today = todayKey();

  if (treatment.endDate && treatment.endDate < today) {
    return [];
  }

  const times = [...new Set(treatment.times)]
    .filter(isValidTime)
    .sort();

  if (times.length === 0) return [];

  const granted = await requestNotificationPermissions();

  if (!granted) return [];

  await ensureAndroidChannel();

  const identifiers: string[] = [];

  const body = treatment.dosage
    ? `Il est l'heure de prendre ${treatment.name} (${treatment.dosage}).`
    : `Il est l'heure de prendre ${treatment.name}.`;

  // Traitement permanent ayant déjà commencé.
  const useDailyReminder =
    !treatment.endDate &&
    treatment.startDate <= today;

  // Traitement permanent : rappels quotidiens.
  if (useDailyReminder) {
    for (const time of times) {
      const [hour, minute] = time.split(':').map(Number);

      try {
        const identifier =
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Rappel de prise',
              body,
              sound: 'default',
              data: {
                type: 'treatment',
                treatmentId: treatment.id,
                scheduledTime: time,
              },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              channelId: MEDICATION_CHANNEL_ID,
            },
          });

        identifiers.push(identifier);
      } catch (error) {
        console.warn(
          '[notifications] Rappel quotidien impossible :',
          error
        );
      }
    }

    return identifiers;
  }

  // Traitement temporaire ou commençant dans le futur.
  const reminders = calculerRappels(
    treatment,
    new Date(),
    30
  );

  for (const reminder of reminders) {
    if (reminder.date.getTime() <= Date.now()) {
      continue;
    }

    try {
      const identifier =
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Rappel de prise',
            body,
            sound: 'default',
            data: {
              type: 'treatment',
              treatmentId: treatment.id,
              scheduledTime: reminder.time,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.date,
            channelId: MEDICATION_CHANNEL_ID,
          },
        });

      identifiers.push(identifier);
    } catch (error) {
      console.warn(
        '[notifications] Rappel daté impossible :',
        error
      );
    }
  }

  return identifiers;
}

/** Date à laquelle le rappel du rendez-vous doit être envoyé, ou null. */
export function getAppointmentReminderDate(
  appointment: Pick<Appointment, 'date' | 'time' | 'reminderMinutes'>
): Date | null {
  if (appointment.reminderMinutes === null) return null;
  const appointmentDate = combineDateAndTime(appointment.date, appointment.time);
  if (!appointmentDate) return null;
  return new Date(appointmentDate.getTime() - appointment.reminderMinutes * 60_000);
}

/**
 * Annule l'ancien rappel du rendez-vous puis programme le nouveau.
 * Retourne l'identifiant de la notification, ou null si aucun rappel.
 */
export async function scheduleAppointmentReminder(
  appointment: Appointment
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  if (appointment.notificationId) {
    await cancelNotifications([appointment.notificationId]);
  }

  const reminderDate = getAppointmentReminderDate(appointment);
  if (!reminderDate || reminderDate.getTime() <= Date.now()) return null;

  const granted = await requestNotificationPermissions();
  if (!granted) return null;

  try {
    await ensureAndroidChannel();
  } catch (error) {
    console.warn('[notifications] Erreur de canal :', error);
  }

  const doctorLabel = appointment.specialty
    ? `${appointment.doctorName} (${appointment.specialty})`
    : appointment.doctorName;

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rendez-vous médical',
        body: `Rendez-vous avec ${doctorLabel} le ${formatDateMedium(appointment.date)} à ${appointment.time}.`,
        sound: 'default',
        data: {
          type: 'appointment',
          appointmentId: appointment.id,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
        channelId: MEDICATION_CHANNEL_ID,
      },
    });
  } catch (error) {
    console.warn('[notifications] Programmation rendez-vous impossible :', error);
    return null;
  }
}

export async function cancelAppointmentReminder(
  notificationId: string | null
): Promise<void> {
  if (!notificationId) return;
  await cancelNotifications([notificationId]);
}
