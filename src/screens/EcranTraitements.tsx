import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/NavigateurApp';
import { TreatmentCard } from '../components/CarteTraitement';
import { Button, Card, EmptyState } from '../components/common';
import { colors, radius, spacing, typography } from '../constants/theme';
import {
  deleteTreatment,
  getAllTreatments,
  getTreatmentById,
  setTreatmentActive,
  setTreatmentNotificationIds,
} from '../database/traitementRepo';
import {
  cancelNotifications,
  scheduleTreatmentReminders,
} from '../services/serviceNotification';
import type { Treatment } from '../types/modeles';
import { todayKey } from '../utils/utilitairesDate';

export function TreatmentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const all = await getAllTreatments();
      setTreatments(all);
    } catch (error) {
      console.warn('[treatments] Erreur de chargement :', error);
      Alert.alert('Erreur', 'Impossible de charger les traitements.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const activeTreatments = useMemo(
    () => treatments.filter((treatment) => treatment.active),
    [treatments]
  );
  const archivedTreatments = useMemo(
    () => treatments.filter((treatment) => !treatment.active),
    [treatments]
  );

  const handleRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const handleToggleActive = async (treatment: Treatment, active: boolean) => {
    try {
      await setTreatmentActive(treatment.id, active);
      const updated = await getTreatmentById(treatment.id);
      if (updated) {
        const notificationIds = await scheduleTreatmentReminders(updated);
        await setTreatmentNotificationIds(updated.id, notificationIds);

        const isInRange =
          !updated.endDate || updated.endDate >= todayKey();
        if (
          active &&
          isInRange &&
          updated.times.length > 0 &&
          notificationIds.length === 0 &&
          Platform.OS !== 'web'
        ) {
          Alert.alert(
            'Rappels non programmés',
            "Autorisez les notifications dans les réglages de votre appareil pour recevoir les rappels de prise."
          );
        }
      }
      await load();
    } catch (error) {
      console.warn('[treatments] toggle error', error);
      Alert.alert('Erreur', 'Impossible de modifier ce traitement.');
    }
  };

  const handleDelete = (treatment: Treatment) => {
    const message = `Supprimer « ${treatment.name} » de la liste ? Son historique de prises sera conservé.`;
    const remove = async () => {
      try {
        await cancelNotifications(treatment.notificationIds);
        await deleteTreatment(treatment.id);
        await load();
      } catch (error) {
        console.warn('[treatments] delete error', error);
        Alert.alert('Erreur', 'Impossible de supprimer ce traitement.');
      }
    };
    if (Platform.OS === 'web') {
      const browser = globalThis as typeof globalThis & {
        confirm?: (message: string) => boolean;
      };
      if (browser.confirm?.(message)) void remove();
      return;
    }
    Alert.alert('Supprimer le traitement', message, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => { void remove(); } },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Chargement des traitements…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.topRow}>
        <View style={styles.topText}>
          <Text style={styles.topTitle}>Mes traitements</Text>
          <Text style={styles.topSubtitle}>
            {activeTreatments.length} actif{activeTreatments.length > 1 ? 's' : ''}
            {archivedTreatments.length > 0
              ? ` · ${archivedTreatments.length} archivé${archivedTreatments.length > 1 ? 's' : ''}`
              : ''}
          </Text>
        </View>
        <Button
          title="Ajouter"
          icon="add"
          size="sm"
          onPress={() => navigation.navigate('TreatmentForm')}
        />
      </View>

      {treatments.length === 0 ? (
        <Card>
          <EmptyState
            icon="medkit-outline"
            title="Aucun traitement"
            message="Ajoutez vos médicaments, leurs horaires de prise et recevez des rappels automatiques."
            actionLabel="Ajouter un traitement"
            actionIcon="add"
            onAction={() => navigation.navigate('TreatmentForm')}
          />
        </Card>
      ) : (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Actifs</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{activeTreatments.length}</Text>
            </View>
          </View>

          {activeTreatments.length === 0 ? (
            <Card style={styles.emptySectionCard}>
              <Text style={styles.emptySectionText}>
                Aucun traitement actif. Réactivez un traitement archivé ou ajoutez-en un nouveau.
              </Text>
            </Card>
          ) : (
            activeTreatments.map((treatment) => (
              <TreatmentCard
                key={treatment.id}
                treatment={treatment}
                onPress={() =>
                  navigation.navigate('TreatmentForm', { treatmentId: treatment.id })
                }
                onToggleActive={(active) => {
                  void handleToggleActive(treatment, active);
                }}
                onDelete={() => handleDelete(treatment)}
              />
            ))
          )}

          {archivedTreatments.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Archivés</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>{archivedTreatments.length}</Text>
                </View>
              </View>
              {archivedTreatments.map((treatment) => (
                <TreatmentCard
                  key={treatment.id}
                  treatment={treatment}
                  onPress={() =>
                    navigation.navigate('TreatmentForm', { treatmentId: treatment.id })
                  }
                  onToggleActive={(active) => {
                    void handleToggleActive(treatment, active);
                  }}
                  onDelete={() => handleDelete(treatment)}
                />
              ))}
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  loadingText: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  topText: {
    flex: 1,
  },
  topTitle: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  topSubtitle: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  countBadge: {
    minWidth: 22,
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
  },
  countText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  emptySectionCard: {
    marginBottom: spacing.lg,
  },
  emptySectionText: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
