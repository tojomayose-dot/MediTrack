import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { RootStackParamList } from '../navigation/NavigateurApp';
import { Button, FormField } from '../components/common';
import { colors, radius, spacing, typography } from '../constants/theme';
import {
  createTreatment,
  getTreatmentById,
  setTreatmentNotificationIds,
  updateTreatment,
} from '../database/traitementRepo';
import { scheduleTreatmentReminders } from '../services/serviceNotification';
import type { Treatment, TreatmentInput } from '../types/modeles';
import {
  formatDateInput,
  normalizeTime,
  parseDateInput,
  todayKey,
} from '../utils/utilitairesDate';

type TreatmentFormScreenProps = NativeStackScreenProps<RootStackParamList, 'TreatmentForm'>;

const QUICK_TIMES = [
  { label: 'Matin', time: '08:00' },
  { label: 'Midi', time: '12:00' },
  { label: 'Soir', time: '19:00' },
  { label: 'Coucher', time: '22:00' },
];

export function TreatmentFormScreen({ navigation, route }: TreatmentFormScreenProps) {
  const treatmentId = route.params?.treatmentId;
  const isEditing = treatmentId !== undefined;

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [existing, setExisting] = useState<Treatment | null>(null);

  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [startDateInput, setStartDateInput] = useState(() => formatDateInput(todayKey()));
  const [endDateInput, setEndDateInput] = useState('');
  const [times, setTimes] = useState<string[]>([]);
  const [timeInput, setTimeInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let mounted = true;

    if (treatmentId === undefined) {
      return;
    }

    (async () => {
      try {
        const treatment = await getTreatmentById(treatmentId);
        if (!mounted) return;
        if (!treatment) {
          Alert.alert('Introuvable', "Ce traitement n'existe plus.");
          navigation.goBack();
          return;
        }
        setExisting(treatment);
        setName(treatment.name);
        setDosage(treatment.dosage);
        setInstructions(treatment.instructions ?? '');
        setStartDateInput(formatDateInput(treatment.startDate));
        setEndDateInput(treatment.endDate ? formatDateInput(treatment.endDate) : '');
        setTimes(treatment.times);
      } catch (error) {
        console.warn('[treatment form] load error', error);
        if (mounted) {
          Alert.alert('Erreur', 'Impossible de charger le traitement.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [treatmentId, navigation]);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleAddTime = () => {
    const normalized = normalizeTime(timeInput);
    if (!normalized) {
      setErrors((prev) => ({
        ...prev,
        time: 'Format attendu : HH:MM (ex. 08:30).',
      }));
      return;
    }
    if (times.includes(normalized)) {
      setErrors((prev) => ({ ...prev, time: 'Cet horaire est déjà ajouté.' }));
      return;
    }
    setTimes((prev) => [...prev, normalized].sort());
    setTimeInput('');
    clearError('time');
    clearError('times');
  };

  const handleRemoveTime = (time: string) => {
    setTimes((prev) => prev.filter((item) => item !== time));
  };

  const handleQuickTime = (time: string) => {
    if (times.includes(time)) {
      handleRemoveTime(time);
      return;
    }
    setTimes((prev) => [...prev, time].sort());
    clearError('times');
  };

  const handleSave = async () => {
    if (saveLock.current) return;
    if (isEditing && !existing) {
      Alert.alert('Erreur', 'Le traitement doit être chargé avant toute modification.');
      return;
    }
    const nextErrors: Record<string, string> = {};

    const trimmedName = name.trim();
    if (!trimmedName) {
      nextErrors.name = 'Le nom du médicament est obligatoire.';
    }

    const startDate = parseDateInput(startDateInput);
    if (!startDate) {
      nextErrors.startDate = 'Date invalide. Format attendu : JJ/MM/AAAA.';
    }

    let endDate: string | null = null;
    if (endDateInput.trim()) {
      endDate = parseDateInput(endDateInput);
      if (!endDate) {
        nextErrors.endDate = 'Date invalide. Format attendu : JJ/MM/AAAA.';
      } else if (startDate && endDate < startDate) {
        nextErrors.endDate = 'La date de fin ne peut pas précéder la date de début.';
      }
    }

    let finalTimes = [...times];
    if (timeInput.trim()) {
      const normalized = normalizeTime(timeInput);
      if (!normalized) {
        nextErrors.time = 'Format attendu : HH:MM (ex. 08:30).';
      } else if (finalTimes.includes(normalized)) {
        nextErrors.time = 'Cet horaire est déjà ajouté.';
      } else {
        finalTimes = [...finalTimes, normalized].sort();
      }
    }
    if (finalTimes.length === 0) {
      nextErrors.times = 'Ajoutez au moins un horaire de prise.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !startDate) return;

    saveLock.current = true;
    setSaving(true);
    try {
      const input: TreatmentInput = {
        name: trimmedName,
        dosage: dosage.trim(),
        instructions: instructions.trim() || null,
        startDate,
        endDate,
        active: existing?.active ?? true,
        times: finalTimes,
      };

      const saved = existing
        ? await updateTreatment(existing.id, input)
        : await createTreatment(input);
      if (!saved) throw new Error('Traitement introuvable');

      let notificationIds: string[] = [];
      try {
        notificationIds = await scheduleTreatmentReminders(saved);
        await setTreatmentNotificationIds(saved.id, notificationIds);
      } catch (notificationError) {
        console.warn('[treatment form] rappel non programmé', notificationError);
        notificationIds = [];
      }

      const isInRange = !saved.endDate || saved.endDate >= todayKey();
      if (
        saved.active &&
        isInRange &&
        finalTimes.length > 0 &&
        notificationIds.length === 0 &&
        Platform.OS !== 'web'
      ) {
        Alert.alert(
          'Rappels non programmés',
          "Le traitement est enregistré, mais les rappels n'ont pas pu être activés. Vérifiez les autorisations de notifications dans les réglages.",
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
        return;
      }

      navigation.goBack();
    } catch (error) {
      console.warn('[treatment form] save error', error);
      Alert.alert('Erreur', "Impossible d'enregistrer le traitement.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FormField
          label="Nom du médicament *"
          value={name}
          onChangeText={(text) => {
            setName(text);
            clearError('name');
          }}
          placeholder="ex. Levothyrox, Doliprane…"
          autoCapitalize="sentences"
          error={errors.name}
        />

        <FormField
          label="Dosage / posologie"
          value={dosage}
          onChangeText={setDosage}
          placeholder="ex. 1 comprimé, 500 mg"
          error={errors.dosage}
        />

        <FormField
          label="Instructions"
          value={instructions}
          onChangeText={setInstructions}
          placeholder="ex. À prendre au cours du repas"
          multiline
          error={errors.instructions}
        />

        <View style={styles.dateRow}>
          <FormField
            label="Début *"
            value={startDateInput}
            onChangeText={(text) => {
              setStartDateInput(text);
              clearError('startDate');
            }}
            placeholder="JJ/MM/AAAA"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            containerStyle={styles.dateField}
            error={errors.startDate}
          />
          <FormField
            label="Fin (optionnel)"
            value={endDateInput}
            onChangeText={(text) => {
              setEndDateInput(text);
              clearError('endDate');
            }}
            placeholder="JJ/MM/AAAA"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            containerStyle={styles.dateField}
            error={errors.endDate}
          />
        </View>

        <Text style={styles.sectionLabel}>Horaires de prise *</Text>

        <View style={styles.quickRow}>
          {QUICK_TIMES.map((item) => {
            const selected = times.includes(item.time);
            return (
              <Pressable
                key={item.time}
                onPress={() => handleQuickTime(item.time)}
                style={[styles.quickChip, selected && styles.quickChipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                  size={15}
                  color={selected ? colors.primaryDark : colors.primary}
                />
                <Text style={[styles.quickChipText, selected && styles.quickChipTextSelected]}>
                  {item.label} · {item.time}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.timeInputRow}>
          <FormField
            value={timeInput}
            onChangeText={(text) => {
              setTimeInput(text);
              clearError('time');
            }}
            placeholder="HH:MM (ex. 08:30)"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            onSubmitEditing={handleAddTime}
            returnKeyType="done"
            containerStyle={styles.timeField}
            error={errors.time}
          />
          <Button
            title="Ajouter"
            icon="add"
            variant="secondary"
            onPress={handleAddTime}
            style={styles.addTimeButton}
          />
        </View>

        {times.length > 0 ? (
          <View style={styles.timesList}>
            {times.map((time) => (
              <Pressable
                key={time}
                onPress={() => handleRemoveTime(time)}
                style={styles.timeChip}
                accessibilityRole="button"
                accessibilityLabel={`Supprimer l'horaire ${time}`}
              >
                <Ionicons name="time-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.timeChipText}>{time}</Text>
                <Ionicons name="close-circle" size={17} color={colors.primaryDark} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {errors.times ? <Text style={styles.fieldError}>{errors.times}</Text> : null}

        <View style={styles.infoBox}>
          <Ionicons name="notifications-outline" size={20} color={colors.primaryDark} />
          <Text style={styles.infoText}>
            Les rappels dépendent des dates du traitement et des autorisations de votre appareil.
            Les notifications natives restent à valider ; elles ne sont pas disponibles sur le web.
          </Text>
        </View>

        <Button
          title={isEditing ? 'Enregistrer les modifications' : 'Ajouter le traitement'}
          icon="checkmark-circle-outline"
          size="lg"
          fullWidth
          loading={saving}
          onPress={() => {
            void handleSave();
          }}
          style={styles.saveButton}
        />
        <Button
          title="Annuler"
          variant="ghost"
          fullWidth
          disabled={saving}
          onPress={() => navigation.goBack()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    backgroundColor: colors.surface,
  },
  quickChipSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  quickChipText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.primaryDark,
  },
  quickChipTextSelected: {
    fontWeight: typography.weight.semibold,
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  timeField: {
    flex: 1,
    marginBottom: spacing.sm,
  },
  addTimeButton: {
    height: 46,
  },
  timesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
  },
  timeChipText: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  fieldError: {
    fontSize: typography.size.xs,
    color: colors.danger,
    fontWeight: typography.weight.medium,
    marginBottom: spacing.md,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    padding: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  infoText: {
    flex: 1,
    fontSize: typography.size.sm,
    color: colors.primaryDark,
    lineHeight: 19,
  },
  saveButton: {
    marginBottom: spacing.sm,
  },
});
