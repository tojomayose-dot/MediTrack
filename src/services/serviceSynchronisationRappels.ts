
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  getAllTreatments,
  setTreatmentNotificationIds,
} from '../database/traitementRepo';

import {
  requestNotificationPermissions,
  scheduleTreatmentReminders,
} from './serviceNotification';

export interface RapportSynchronisation {
  traitements: number;
  rappels: number;
  erreurs: number;
  permissionAccordee: boolean;
}

let synchronisationEnCours:
  Promise<RapportSynchronisation> | null = null;

/**
 * Synchronise les rappels enregistrés dans SQLite
 * avec les notifications locales du smartphone.
 */
async function executerSynchronisation():
  Promise<RapportSynchronisation> {

  const rapport: RapportSynchronisation = {
    traitements: 0,
    rappels: 0,
    erreurs: 0,
    permissionAccordee: false,
  };

  if (Platform.OS === 'web') {
    return rapport;
  }

  rapport.permissionAccordee =
    await requestNotificationPermissions();

  if (!rapport.permissionAccordee) {
    return rapport;
  }

  const traitements = await getAllTreatments();

  const notifications =
    await Notifications.getAllScheduledNotificationsAsync();

  // Sélectionner uniquement les rappels des traitements.
  // Les notifications des rendez-vous sont préservées.
  const rappelsTraitements = notifications.filter(
    (notification) =>
      notification.content.data?.type === 'treatment'
  );

  const traitementIds = new Set(
    traitements.map((traitement) => traitement.id)
  );

  // Supprimer les notifications des traitements
  // qui n'existent plus dans SQLite.
  for (const notification of rappelsTraitements) {
    const traitementId = Number(
      notification.content.data?.treatmentId
    );

    if (!traitementIds.has(traitementId)) {
      try {
        await Notifications.cancelScheduledNotificationAsync(
          notification.identifier
        );
      } catch (error) {
        rapport.erreurs++;

        console.warn(
          '[synchronisation] Annulation impossible :',
          error
        );
      }
    }
  }

  // Réconcilier les traitements et leurs notifications.
  for (const traitement of traitements) {
    try {
      const identifiantsExistants = rappelsTraitements
        .filter(
          (notification) =>
            Number(notification.content.data?.treatmentId) ===
            traitement.id
        )
        .map((notification) => notification.identifier);

      // Réunir les identifiants SQLite et ceux
      // réellement présents sur le smartphone.
      const notificationIds = [
        ...new Set([
          ...traitement.notificationIds,
          ...identifiantsExistants,
        ]),
      ];

      // Annuler les anciens rappels et les reprogrammer.
      const nouveauxIds = await scheduleTreatmentReminders({
        ...traitement,
        notificationIds,
      });

      // Enregistrer les nouveaux identifiants dans SQLite.
      await setTreatmentNotificationIds(
        traitement.id,
        nouveauxIds
      );

      rapport.traitements++;
      rapport.rappels += nouveauxIds.length;

    } catch (error) {
      rapport.erreurs++;

      console.warn(
        '[synchronisation] Erreur traitement :',
        traitement.id,
        error
      );
    }
  }

  console.info(
    '[synchronisation] Rapport :',
    rapport
  );

  return rapport;
}

/**
 * Empêche plusieurs synchronisations simultanées.
 */
export function synchroniserRappels():
  Promise<RapportSynchronisation> {

  if (synchronisationEnCours) {
    return synchronisationEnCours;
  }

  synchronisationEnCours =
    executerSynchronisation().finally(() => {
      synchronisationEnCours = null;
    });

  return synchronisationEnCours;
}
