import React, { useCallback, useEffect, useState } from 'react';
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
import { initDatabase } from './src/database/baseDeDonnees';
import { syncMissedIntakes } from './src/database/priseRepo';
import {
  configureNotificationHandler,
  initializeNotifications,
} from './src/services/serviceNotification';
import { colors, radius, spacing, typography } from './src/constants/theme';
import { todayKey } from './src/utils/utilitairesDate';

configureNotificationHandler();

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bootstrap = useCallback(async () => {
    setError(null);
    setReady(false);
    try {
      await initDatabase();
      await syncMissedIntakes(todayKey());
      setReady(true);
      // Initialisation des notifications sans bloquer l'affichage.
      initializeNotifications().catch((notifError) => {
        console.warn('[app] Initialisation notifications impossible :', notifError);
      });
    } catch (bootstrapError) {
      console.warn('[app] Bootstrap error :', bootstrapError);
      setError("Impossible d'initialiser la base de données locale.");
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (error) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <Text style={styles.errorTitle}>Une erreur est survenue</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => {
              void bootstrap();
            }}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!ready) {
    return (
      <View style={styles.centered}>
        <StatusBar style="dark" />
        <Text style={styles.brand}>MediTrack</Text>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Préparation de votre suivi médical…</Text>
      </View>
    );
  }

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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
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
