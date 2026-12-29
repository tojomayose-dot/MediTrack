import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card, type BadgeTone } from './common';
import { colors, radius, spacing, typography } from '../constants/theme';
import type { ScheduledIntake } from '../types/modeles';
import { formatClockTime } from '../utils/utilitairesDate';

interface IntakeCheckCardProps {
  intake: ScheduledIntake;
  isLate?: boolean;
  onToggleTaken: () => void;
  onMarkMissed: () => void;
}

export function IntakeCheckCard({
  intake,
  isLate = false,
  onToggleTaken,
  onMarkMissed,
}: IntakeCheckCardProps) {
  const isTaken = intake.status === 'taken';
  const isMissed = intake.status === 'missed';

  const accentColor = isTaken
    ? colors.success
    : isMissed
      ? colors.danger
      : isLate
        ? colors.warning
        : colors.primary;

  let badgeLabel = 'En attente';
  let badgeTone: BadgeTone = 'neutral';
  if (isTaken) {
    badgeLabel = 'Prise';
    badgeTone = 'success';
  } else if (isMissed) {
    badgeLabel = 'Manquée';
    badgeTone = 'danger';
  } else if (isLate) {
    badgeLabel = 'En retard';
    badgeTone = 'warning';
  }

  const takenTime = intake.takenAt ? formatClockTime(intake.takenAt) : '';

  return (
    <Card style={styles.card} padded={false}>
      <View style={[styles.accentBar, { backgroundColor: accentColor }]} />

      <View style={styles.row}>
        <Pressable
          onPress={onToggleTaken}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isTaken }}
          accessibilityLabel={
            isTaken
              ? `Annuler la prise de ${intake.treatmentName}`
              : `Marquer ${intake.treatmentName} comme prise`
          }
          style={({ pressed }) => [styles.checkButton, pressed && styles.pressed]}
        >
          {isTaken ? (
            <View style={[styles.checkCircle, styles.checkCircleTaken]}>
              <Ionicons name="checkmark" size={22} color={colors.white} />
            </View>
          ) : isMissed ? (
            <View style={[styles.checkCircle, styles.checkCircleMissed]}>
              <Ionicons name="close" size={20} color={colors.danger} />
            </View>
          ) : (
            <View
              style={[
                styles.checkCircle,
                { borderColor: isLate ? colors.warning : colors.borderStrong },
              ]}
            >
              <Ionicons
                name="checkmark"
                size={20}
                color={colors.borderStrong}
              />
            </View>
          )}
        </Pressable>

        <View style={styles.content}>
          <View style={styles.topRow}>
            <Text style={styles.time}>{intake.scheduledTime}</Text>
            <Badge label={badgeLabel} tone={badgeTone} />
          </View>

          <Text style={styles.name} numberOfLines={2}>
            {intake.treatmentName}
          </Text>
          <Text style={styles.dosage} numberOfLines={1}>
            {intake.dosage || 'Dosage non précisé'}
          </Text>

          {intake.instructions ? (
            <Text style={styles.instructions} numberOfLines={2}>
              {intake.instructions}
            </Text>
          ) : null}

          <View style={styles.footerRow}>
            {isTaken ? (
              <Text style={styles.takenCaption}>
                {takenTime ? `Prise à ${takenTime}` : 'Prise enregistrée'}
              </Text>
            ) : isMissed ? (
              <Text style={styles.missedCaption}>Non prise</Text>
            ) : (
              <Text style={[styles.pendingCaption, isLate && styles.lateCaption]}>
                {isLate ? 'Prise en retard' : 'À prendre'}
              </Text>
            )}

            {isTaken ? (
              <Pressable onPress={onToggleTaken} hitSlop={8}>
                <Text style={styles.secondaryAction}>Annuler</Text>
              </Pressable>
            ) : isMissed ? (
              <Pressable onPress={onToggleTaken} hitSlop={8}>
                <Text style={styles.primaryAction}>Marquer prise</Text>
              </Pressable>
            ) : (
              <Pressable onPress={onMarkMissed} hitSlop={8}>
                <Text style={styles.dangerAction}>Signaler manquée</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: spacing.lg + 4,
    paddingRight: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  checkButton: {
    marginTop: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  checkCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkCircleTaken: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkCircleMissed: {
    backgroundColor: colors.dangerLight,
    borderColor: colors.danger,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  time: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  name: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.semibold,
    color: colors.text,
  },
  dosage: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  instructions: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  takenCaption: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.successDark,
  },
  missedCaption: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.dangerDark,
  },
  pendingCaption: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.textSecondary,
  },
  lateCaption: {
    color: colors.warningDark,
  },
  primaryAction: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  secondaryAction: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.textSecondary,
  },
  dangerAction: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.danger,
  },
});
