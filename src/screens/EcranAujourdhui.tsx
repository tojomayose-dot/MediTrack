import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabParamList, RootStackParamList } from '../navigation/NavigateurApp';
import { AppointmentCard } from '../components/CarteRendezVous';
import { IntakeCheckCard } from '../components/CartePriseTraitement';
import { Card, EmptyState } from '../components/common';
import { colors, radius, shadows, spacing, typography } from '../constants/theme';
import {
  clearIntakeLog,
  getIntakesForDate,
  markIntakeMissed,
  markIntakeTaken,
  syncMissedIntakes,
} from '../database/priseRepo';
import { getUpcomingAppointments } from '../database/rendezVousRepo';
import type { Appointment, ScheduledIntake } from '../types/modeles';
import {
  combineDateAndTime,
  formatDateLongCapitalized,
  getGreeting,
  todayKey,
} from '../utils/utilitairesDate';

const LATE_GRACE_MS = 30 * 60_000;

type TodayNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Today'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

function SectionHeader({ title, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function TodayScreen() {
  const navigation = useNavigation<TodayNavigationProp>();
  const [intakes, setIntakes] = useState<ScheduledIntake[]>([]);
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      await syncMissedIntakes(todayKey());
      const today = todayKey();
      const [todayIntakes, nextAppointments] = await Promise.all([
        getIntakesForDate(today),
        getUpcomingAppointments(3),
      ]);
      setIntakes(todayIntakes);
      setUpcoming(nextAppointments);
      setNow(new Date());
    } catch (error) {
      console.warn('[today] Erreur de chargement :', error);
      Alert.alert('Erreur', "Impossible de charger les données de la journée.");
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

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const handleToggleTaken = async (intake: ScheduledIntake) => {
    try {
      if (intake.status === 'taken') {
        await clearIntakeLog(intake.treatmentId, intake.scheduledDate, intake.scheduledTime);
      } else {
        await markIntakeTaken(intake.treatmentId, intake.scheduledDate, intake.scheduledTime);
      }
      await load();
    } catch (error) {
      console.warn('[today] toggle error', error);
      Alert.alert('Erreur', "Impossible de mettre à jour la prise.");
    }
  };

  const handleMarkMissed = async (intake: ScheduledIntake) => {
    try {
      await markIntakeMissed(intake.treatmentId, intake.scheduledDate, intake.scheduledTime);
      await load();
    } catch (error) {
      console.warn('[today] mark missed error', error);
      Alert.alert('Erreur', "Impossible de mettre à jour la prise.");
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Chargement de la journée…</Text>
      </View>
    );
  }

  const today = todayKey();
  const total = intakes.length;
  const takenCount = intakes.filter((intake) => intake.status === 'taken').length;
  const missedCount = intakes.filter((intake) => intake.status === 'missed').length;
  const pendingCount = total - takenCount - missedCount;
  const progress = total > 0 ? takenCount / total : 0;

  const isIntakeLate = (intake: ScheduledIntake): boolean => {
    if (intake.status !== 'pending') return false;
    const scheduled = combineDateAndTime(intake.scheduledDate, intake.scheduledTime);
    if (!scheduled) return false;
    return scheduled.getTime() + LATE_GRACE_MS < now.getTime();
  };

  let summaryCaption: string;
  if (total === 0) {
    summaryCaption = 'Aucune prise programmée pour le moment';
  } else if (pendingCount === 0 && missedCount === 0) {
    summaryCaption = 'Toutes les prises sont faites, bravo !';
  } else if (pendingCount === 0) {
    summaryCaption = `Journée terminée · ${missedCount} prise${missedCount > 1 ? 's' : ''} manquée${missedCount > 1 ? 's' : ''}`;
  } else {
    summaryCaption = `${pendingCount} prise${pendingCount > 1 ? 's' : ''} restante${pendingCount > 1 ? 's' : ''}${
      missedCount > 0 ? ` · ${missedCount} manquée${missedCount > 1 ? 's' : ''}` : ''
    }`;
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
      <View style={styles.intro}>
        <Text style={styles.greeting}>{getGreeting(now.getHours())}</Text>
        <Text style={styles.dateTitle}>{formatDateLongCapitalized(today)}</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <View>
            <Text style={styles.summaryLabel}>Prises du jour</Text>
            <Text style={styles.summaryValue}>
              {takenCount}
              <Text style={styles.summaryTotal}> / {total}</Text>
            </Text>
          </View>
          <View style={styles.summaryIcon}>
            <Ionicons name="checkmark-done-outline" size={26} color={colors.white} />
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <Text style={styles.summaryCaption}>{summaryCaption}</Text>
      </View>

      <SectionHeader
        title="Prises du jour"
        actionLabel={total > 0 ? 'Traitements' : undefined}
        onAction={
          total > 0 ? () => navigation.navigate('Treatments') : undefined
        }
      />

      {intakes.length === 0 ? (
        <Card>
          <EmptyState
            icon="medkit-outline"
            title="Aucune prise prévue"
            message="Ajoutez un traitement pour suivre vos médicaments au quotidien et recevoir des rappels."
            actionLabel="Ajouter un traitement"
            actionIcon="add"
            onAction={() => navigation.navigate('TreatmentForm')}
            style={styles.emptyState}
          />
        </Card>
      ) : (
        intakes.map((intake) => (
          <IntakeCheckCard
            key={intake.key}
            intake={intake}
            isLate={isIntakeLate(intake)}
            onToggleTaken={() => {
              void handleToggleTaken(intake);
            }}
            onMarkMissed={() => {
              void handleMarkMissed(intake);
            }}
          />
        ))
      )}

      <SectionHeader
        title="Prochains rendez-vous"
        actionLabel={upcoming.length > 0 ? 'Voir tout' : undefined}
        onAction={upcoming.length > 0 ? () => navigation.navigate('Appointments') : undefined}
      />

      {upcoming.length === 0 ? (
        <Card style={styles.noAppointmentCard}>
          <View style={styles.noAppointmentRow}>
            <View style={styles.noAppointmentIcon}>
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.noAppointmentText}>Aucun rendez-vous à venir.</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('Appointments')}
            style={({ pressed }) => [styles.planButton, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={16} color={colors.primaryDark} />
            <Text style={styles.planButtonText}>Planifier un rendez-vous</Text>
          </Pressable>
        </Card>
      ) : (
        upcoming.map((appointment) => (
          <AppointmentCard
            key={appointment.id}
            appointment={appointment}
            compact
            onPress={() => navigation.navigate('Appointments')}
          />
        ))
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
  intro: {
    marginBottom: spacing.lg,
  },
  greeting: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
    fontWeight: typography.weight.medium,
  },
  dateTitle: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.xl,
    ...shadows.floating,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: 'rgba(255,255,255,0.85)',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  summaryValue: {
    fontSize: typography.size.display,
    fontWeight: typography.weight.bold,
    color: colors.white,
    marginTop: spacing.xs,
  },
  summaryTotal: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.medium,
    color: 'rgba(255,255,255,0.75)',
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.white,
  },
  summaryCaption: {
    fontSize: typography.size.sm,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: typography.weight.medium,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  sectionAction: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  emptyState: {
    paddingVertical: spacing.xl,
  },
  noAppointmentCard: {
    gap: spacing.md,
  },
  noAppointmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  noAppointmentIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noAppointmentText: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
    flex: 1,
  },
  planButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
  },
  planButtonText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  pressed: {
    opacity: 0.75,
  },
});
