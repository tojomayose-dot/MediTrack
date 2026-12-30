
import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AppNavigator from './src/navigation/NavigateurApp';

import {
  initDatabase,
} from './src/database/baseDeDonnees';

import {
  syncMissedIntakes,
} from './src/database/priseRepo';

import {
  configureNotificationHandler,
  initializeNotifications,
} from './src/services/serviceNotification';

import {
  synchroniserRappels,
} from './src/services/serviceSynchronisationRappels';

import {
  colors,
  radius,
  spacing,
  typography,
} from './src/constants/theme';

import {
  todayKey,
} from './src/utils/utilitairesDate';

// Configuration du comportement des notifications
// lorsque l'application est ouverte.
configureNotificationHandler();

export default function App() {
  const [ready, setReady] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  /**
   * Initialisation de l'application.
   */
  const bootstrap = useCallback(async () => {
    setError(null);
    setReady(false);

    try {
      // Initialisation de la base SQLite.
      await initDatabase();

      // Mise à jour des prises manquées.
      await syncMissedIntakes(todayKey());

      // Initialisation et synchronisation des notifications.
      try {
        const permission =
          await initializeNotifications();

        if (permission) {
          const rapport =
            await synchroniserRappels();

          console.info(
            '[app] Synchronisation des rappels :',
            rapport
          );
        } else {
          console.info(
            '[app] Notifications non autorisées ou indisponibles.'
          );
        }

      } catch (notifError) {
        // Une erreur de notification ne doit pas
        // empêcher l'utilisation de l'application.
        console.warn(
          '[app] Initialisation notifications impossible :',
          notifError
        );
      }

      // L'application est prête.
      setReady(true);

    } catch (bootstrapError) {
      console.warn(
        '[app] Bootstrap error :',
        bootstrapError
      );

      setError(
        "Impossible d'initialiser la base de données locale."
      );
    }

  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Affichage en cas d'erreur d'initialisation.
  if (error) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />

        <View style={styles.centered}>
          <Text style={styles.errorTitle}>
            Une erreur est survenue
          </Text>

          <Text style={styles.errorText}>
            {error}
          </Text>

          <Pressable
            onPress={() => {
              void bootstrap();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryText}>
              Réessayer
            </Text>
          </Pressable>
        </View>
      </SafeAreaProvider>
    );
  }

  // Écran de chargement.
  if (!ready) {
    return (
      <View style={styles.centered}>
        <StatusBar style="dark" />

        <Text style={styles.brand}>
          MediTrack
        </Text>

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text style={styles.loadingText}>
          Préparation de votre suivi médical…
        </Text>
      </View>
    );
  }

  // Navigation principale.
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />

      <AppNavigator />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
    gap: spacing.md,
  },

  brand: {
    fontSize: typography.size.display,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.sm,
  },

  loadingText: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
  },

  errorTitle: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },

  errorText: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },

  retryButton: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },

  retryText: {
    color: colors.white,
    fontSize: typography.size.md,
    fontWeight: typography.weight.semibold,
  },

  pressed: {
    opacity: 0.8,
  },
});
