import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card } from './common';
import { colors, radius, spacing, typography } from '../constants/theme';
import type { Treatment } from '../types/modeles';
import { formatDateMedium } from '../utils/utilitairesDate';

interface TreatmentCardProps {
  treatment: Treatment;
  onPress?: () => void;
  onToggleActive?: (active: boolean) => void;
  onDelete?: () => void;
}

export function TreatmentCard({
  treatment,
  onPress,
  onToggleActive,
  onDelete,
}: TreatmentCardProps) {
  return (
    <Card style={[styles.card, !treatment.active && styles.inactiveCard]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [styles.main, pressed && onPress ? styles.pressed : null]}
      >
        <View style={styles.headerRow}>
          <View style={styles.iconContainer}>
            <Ionicons name="medkit-outline" size={20} color={colors.primary} />
          </View>

          <View style={styles.titleBlock}>
            <Text style={styles.name} numberOfLines={2}>
              {treatment.name}
            </Text>
            <Text style={styles.dosage} numberOfLines={1}>
              {treatment.dosage || 'Dosage non précisé'}
            </Text>
          </View>

          {onToggleActive ? (
            <Switch
              value={treatment.active}
              onValueChange={onToggleActive}
              trackColor={{ false: colors.borderStrong, true: colors.primaryLight }}
              thumbColor={treatment.active ? colors.primary : colors.surface}
              ios_backgroundColor={colors.borderStrong}
              accessibilityLabel={
                treatment.active ? 'Désactiver le traitement' : 'Activer le traitement'
              }
            />
          ) : null}
        </View>

        <View style={styles.timesRow}>
          {treatment.times.length > 0 ? (
            treatment.times.map((time) => (
              <View key={time} style={styles.timeChip}>
                <Ionicons name="time-outline" size={13} color={colors.primaryDark} />
                <Text style={styles.timeText}>{time}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.mutedText}>Aucun horaire défini</Text>
          )}
        </View>

        {treatment.instructions ? (
          <Text style={styles.instructions} numberOfLines={2}>
            {treatment.instructions}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
          <Text style={styles.metaText}>
            {formatDateMedium(treatment.startDate)}
            {treatment.endDate ? ` → ${formatDateMedium(treatment.endDate)}` : ' → en cours'}
          </Text>
        </View>

        {!treatment.active ? (
          <Badge label="Archivé" tone="neutral" icon="pause-circle-outline" />
        ) : null}
      </Pressable>

      {onPress || onDelete ? (
        <View style={styles.footer}>
          {onPress ? (
            <Button
              title="Modifier"
              size="sm"
              variant="outline"
              icon="create-outline"
              onPress={onPress}
            />
          ) : (
            <View />
          )}
          {onDelete ? (
            <Pressable
              onPress={onDelete}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer ${treatment.name}`}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={17} color={colors.danger} />
              <Text style={styles.deleteText}>Supprimer</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
  },
  inactiveCard: {
    backgroundColor: '#FAFCFD',
  },
  main: {
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  name: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  dosage: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  timesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
  },
  timeText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  mutedText: {
    fontSize: typography.size.sm,
    color: colors.textMuted,
  },
  instructions: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  metaText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    fontWeight: typography.weight.medium,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  deleteText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.danger,
  },
});
