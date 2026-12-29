import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from './common';
import { colors, radius, spacing, typography } from '../constants/theme';
import type { Appointment } from '../types/modeles';
import {
  formatDateMedium,
  formatDateParts,
  formatReminderOffset,
  getRelativeDayLabel,
} from '../utils/utilitairesDate';

interface AppointmentCardProps {
  appointment: Appointment;
  compact?: boolean;
  muted?: boolean;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function AppointmentCard({
  appointment,
  compact = false,
  muted = false,
  onPress,
  onEdit,
  onDelete,
}: AppointmentCardProps) {
  const dateParts = formatDateParts(appointment.date);
  const relativeLabel = getRelativeDayLabel(appointment.date);

  return (
    <Card style={[styles.card, muted && styles.mutedCard]} padded={false}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [styles.row, pressed && onPress ? styles.pressed : null]}
      >
        <View style={[styles.dateBlock, muted && styles.dateBlockMuted]}>
          <Text style={[styles.day, muted && styles.mutedText]}>{dateParts.day}</Text>
          <Text style={[styles.month, muted && styles.mutedText]}>{dateParts.month}</Text>
        </View>

        <View style={styles.content}>
          <Text style={[styles.doctor, muted && styles.mutedTitle]} numberOfLines={1}>
            {appointment.doctorName}
          </Text>
          {appointment.specialty ? (
            <Text style={styles.specialty} numberOfLines={1}>
              {appointment.specialty}
            </Text>
          ) : null}

          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.infoText}>
              {appointment.time}
              {compact
                ? ` · ${relativeLabel ?? formatDateMedium(appointment.date)}`
                : ` · ${formatDateMedium(appointment.date)}`}
            </Text>
          </View>

          {appointment.location ? (
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.infoText} numberOfLines={1}>
                {appointment.location}
              </Text>
            </View>
          ) : null}

          {appointment.reminderMinutes !== null ? (
            <View style={styles.reminderRow}>
              <Ionicons name="notifications-outline" size={13} color={colors.primaryDark} />
              <Text style={styles.reminderText}>
                Rappel {formatReminderOffset(appointment.reminderMinutes)}
              </Text>
            </View>
          ) : null}

          {!compact && appointment.notes ? (
            <Text style={styles.notes} numberOfLines={3}>
              {appointment.notes}
            </Text>
          ) : null}
        </View>

        {compact && onPress ? (
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        ) : null}
      </Pressable>

      {!compact && (onEdit || onDelete) ? (
        <View style={styles.footer}>
          {onEdit ? (
            <Button
              title="Modifier"
              size="sm"
              variant="outline"
              icon="create-outline"
              onPress={onEdit}
            />
          ) : (
            <View />
          )}
          {onDelete ? (
            <Pressable
              onPress={onDelete}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer le rendez-vous avec ${appointment.doctorName}`}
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
    overflow: 'hidden',
  },
  mutedCard: {
    backgroundColor: '#FAFCFD',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.lg,
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.8,
  },
  dateBlock: {
    width: 54,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBlockMuted: {
    backgroundColor: '#F1F5F9',
    borderColor: colors.border,
  },
  day: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    lineHeight: 24,
  },
  month: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
    textTransform: 'uppercase',
  },
  mutedText: {
    color: colors.textSecondary,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  doctor: {
    fontSize: typography.size.md + 1,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  mutedTitle: {
    color: colors.textSecondary,
  },
  specialty: {
    fontSize: typography.size.sm,
    color: colors.primaryDark,
    fontWeight: typography.weight.medium,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: 2,
  },
  infoText: {
    flexShrink: 1,
    fontSize: typography.size.sm,
    color: colors.textSecondary,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  reminderText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.primaryDark,
  },
  notes: {
    marginTop: spacing.xs,
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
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
