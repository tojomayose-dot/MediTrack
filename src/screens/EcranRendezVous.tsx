import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppointmentCard } from '../components/CarteRendezVous';
import { Button, Card, EmptyState, FormField } from '../components/common';
import { colors, radius, spacing, typography } from '../constants/theme';
import {
  createAppointment,
  deleteAppointment,
  getAllAppointments,
  setAppointmentNotificationId,
  updateAppointment,
} from '../database/rendezVousRepo';
import {
  cancelAppointmentReminder,
  getAppointmentReminderDate,
  scheduleAppointmentReminder,
} from '../services/serviceNotification';
import type { Appointment, AppointmentInput } from '../types/modeles';
import {
  formatDateInput,
  normalizeTime,
  nowTimeKey,
  parseDateInput,
  todayKey,
} from '../utils/utilitairesDate';

const REMINDER_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Aucun', value: null },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '1 h', value: 60 },
  { label: '1 jour', value: 1440 },
];

export function AppointmentsScreen() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);

  const [doctorName, setDoctorName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [dateInput, setDateInput] = useState(() => formatDateInput(todayKey()));
  const [timeInput, setTimeInput] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(30);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const all = await getAllAppointments();
      setAppointments(all);
    } catch (error) {
      console.warn('[appointments] Erreur de chargement :', error);
      Alert.alert('Erreur', 'Impossible de charger les rendez-vous.');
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

  const { upcoming, past } = useMemo(() => {
    const currentKey = todayKey();
    const currentTime = nowTimeKey();
    const upcomingList: Appointment[] = [];
    const pastList: Appointment[] = [];

    for (const appointment of appointments) {
      const isUpcoming =
        appointment.date > currentKey ||
        (appointment.date === currentKey && appointment.time >= currentTime);
      if (isUpcoming) {
        upcomingList.push(appointment);
      } else {
        pastList.push(appointment);
      }
    }

    pastList.sort((a, b) =>
      a.date === b.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date)
    );

    return { upcoming: upcomingList, past: pastList };
  }, [appointments]);

  const handleRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const openCreate = () => {
    setEditing(null);
    setDoctorName('');
    setSpecialty('');
    setLocation('');
    setDateInput(formatDateInput(todayKey()));
    setTimeInput('09:00');
    setNotes('');
    setReminderMinutes(30);
    setErrors({});
    setModalVisible(true);
  };

  const openEdit = (appointment: Appointment) => {
    setEditing(appointment);
    setDoctorName(appointment.doctorName);
    setSpecialty(appointment.specialty ?? '');
    setLocation(appointment.location ?? '');
    setDateInput(formatDateInput(appointment.date));
    setTimeInput(appointment.time);
    setNotes(appointment.notes ?? '');
    setReminderMinutes(appointment.reminderMinutes);
    setErrors({});
    setModalVisible(true);
  };

  const closeModal = () => {
    if (saveLock.current) return;
    setModalVisible(false);
  };

  const handleSave = async () => {
    if (saveLock.current) return;
    const nextErrors: Record<string, string> = {};

    const trimmedDoctor = doctorName.trim();
    if (!trimmedDoctor) {
      nextErrors.doctorName = 'Le nom du médecin est obligatoire.';
    }

    const parsedDate = parseDateInput(dateInput);
    if (!parsedDate) {
      nextErrors.date = 'Date invalide. Format attendu : JJ/MM/AAAA.';
    }

    const parsedTime = normalizeTime(timeInput);
    if (!parsedTime) {
      nextErrors.time = 'Heure invalide. Format attendu : HH:MM.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !parsedDate || !parsedTime) return;

    saveLock.current = true;
    setSaving(true);
    try {
      const input: AppointmentInput = {
        doctorName: trimmedDoctor,
        specialty: specialty.trim() || null,
        location: location.trim() || null,
        date: parsedDate,
        time: parsedTime,
        notes: notes.trim() || null,
        reminderMinutes,
      };

      let saved: Appointment;
      if (editing) {
        const updated = await updateAppointment(editing.id, input);
        if (!updated) throw new Error('Rendez-vous introuvable');
        saved = updated;
      } else {
        saved = await createAppointment(input);
      }

      let notificationId: string | null = null;
      try {
        notificationId = await scheduleAppointmentReminder(saved);
        await setAppointmentNotificationId(saved.id, notificationId);
      } catch (notificationError) {
        console.warn('[appointments] rappel non programmé', notificationError);
        notificationId = null;
      }

      setModalVisible(false);
      await load();

      const reminderDate = getAppointmentReminderDate(saved);
      const isFutureReminder =
        reminderDate !== null && reminderDate.getTime() > Date.now();
      if (
        saved.reminderMinutes !== null &&
        isFutureReminder &&
        notificationId === null &&
        Platform.OS !== 'web'
      ) {
        Alert.alert(
          'Rappel non programmé',
          "Le rendez-vous est enregistré, mais le rappel n'a pas pu être activé. Vérifiez les autorisations de notifications dans les réglages."
        );
      }
    } catch (error) {
      console.warn('[appointments] save error', error);
      Alert.alert('Erreur', "Impossible d'enregistrer le rendez-vous.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const handleDelete = (appointment: Appointment) => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Confirmer la suppression ?')) return;
      void (async () => {
        try {
          await cancelAppointmentReminder(appointment.notificationId);
          await deleteAppointment(appointment.id);
          await load();
        } catch (error) {
          console.warn('Suppression impossible :', error);
          window.alert('Impossible de supprimer cet élément.');
        }
      })();
      return;
    }
    Alert.alert(
      'Supprimer le rendez-vous',
      `Supprimer le rendez-vous avec ${appointment.doctorName} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await cancelAppointmentReminder(appointment.notificationId);
                await deleteAppointment(appointment.id);
                await load();
              } catch (error) {
                console.warn('[appointments] delete error', error);
                Alert.alert('Erreur', 'Impossible de supprimer le rendez-vous.');
              }
            })();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Chargement des rendez-vous…</Text>
      </View>
    );
  }

  return (
    <>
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
            <Text style={styles.topTitle}>Mes rendez-vous</Text>
            <Text style={styles.topSubtitle}>
              {upcoming.length} à venir
              {past.length > 0 ? ` · ${past.length} passé${past.length > 1 ? 's' : ''}` : ''}
            </Text>
          </View>
          <Button title="Ajouter" icon="add" size="sm" onPress={openCreate} />
        </View>

        {appointments.length === 0 ? (
          <Card>
            <EmptyState
              icon="calendar-outline"
              title="Aucun rendez-vous"
              message="Planifiez vos consultations médicales et recevez un rappel avant chaque rendez-vous."
              actionLabel="Ajouter un rendez-vous"
              actionIcon="add"
              onAction={openCreate}
            />
          </Card>
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>À venir</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{upcoming.length}</Text>
              </View>
            </View>

            {upcoming.length === 0 ? (
              <Card style={styles.emptySectionCard}>
                <Text style={styles.emptySectionText}>Aucun rendez-vous à venir.</Text>
              </Card>
            ) : (
              upcoming.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  onEdit={() => openEdit(appointment)}
                  onDelete={() => handleDelete(appointment)}
                />
              ))
            )}

            {past.length > 0 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Passés</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{past.length}</Text>
                  </View>
                </View>
                {past.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    muted
                    onEdit={() => openEdit(appointment)}
                    onDelete={() => handleDelete(appointment)}
                  />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalHeader,
              { paddingTop: Platform.OS === 'android' ? insets.top + spacing.sm : spacing.md },
            ]}
          >
            <Pressable onPress={closeModal} disabled={saving} hitSlop={8}>
              <Text style={styles.modalCancel}>Annuler</Text>
            </Pressable>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {editing ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}
            </Text>
            <View style={styles.modalSpacer} />
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={[
              styles.modalContent,
              { paddingBottom: Math.max(insets.bottom, spacing.xxl) },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <FormField
              label="Médecin *"
              value={doctorName}
              onChangeText={(text) => {
                setDoctorName(text);
                clearError('doctorName');
              }}
              placeholder="ex. Dr Martin"
              error={errors.doctorName}
            />
            <FormField
              label="Spécialité"
              value={specialty}
              onChangeText={setSpecialty}
              placeholder="ex. Cardiologue, Médecin généraliste…"
            />
            <FormField
              label="Lieu / adresse"
              value={location}
              onChangeText={setLocation}
              placeholder="ex. Cabinet médical, 12 rue des Lilas"
            />

            <View style={styles.dateRow}>
              <FormField
                label="Date *"
                value={dateInput}
                onChangeText={(text) => {
                  setDateInput(text);
                  clearError('date');
                }}
                placeholder="JJ/MM/AAAA"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                containerStyle={styles.dateField}
                error={errors.date}
              />
              <FormField
                label="Heure *"
                value={timeInput}
                onChangeText={(text) => {
                  setTimeInput(text);
                  clearError('time');
                }}
                placeholder="HH:MM"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                containerStyle={styles.dateField}
                error={errors.time}
              />
            </View>

            <Text style={styles.sectionLabel}>Rappel avant le rendez-vous</Text>
            <View style={styles.reminderOptions}>
              {REMINDER_OPTIONS.map((option) => {
                const selected = reminderMinutes === option.value;
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => setReminderMinutes(option.value)}
                    style={[styles.reminderChip, selected && styles.reminderChipSelected]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Ionicons
                      name={selected ? 'notifications' : 'notifications-outline'}
                      size={14}
                      color={selected ? colors.primaryDark : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.reminderChipText,
                        selected && styles.reminderChipTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <FormField
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="ex. Apporter les derniers résultats d'analyses"
              multiline
            />

            <Button
              title={editing ? 'Enregistrer les modifications' : 'Ajouter le rendez-vous'}
              icon="checkmark-circle-outline"
              size="lg"
              fullWidth
              loading={saving}
              onPress={() => {
                void handleSave();
              }}
              style={styles.modalSaveButton}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </>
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
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalCancel: {
    minWidth: 64,
    fontSize: typography.size.md,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  modalTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  modalSpacer: {
    minWidth: 64,
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    padding: spacing.lg,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  dateField: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  reminderOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  reminderChipSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  reminderChipText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.textSecondary,
  },
  reminderChipTextSelected: {
    color: colors.primaryDark,
    fontWeight: typography.weight.semibold,
  },
  modalSaveButton: {
    marginTop: spacing.sm,
  },
});
