import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, FormField } from '../components/common';
import { colors, radius, shadows, spacing, typography } from '../constants/theme';
import {
  createPrescription,
  deletePrescription,
  getAllPrescriptions,
  updatePrescription,
} from '../database/ordonnanceRepo';
import {
  deletePrescriptionImage,
  pickPrescriptionImage,
  savePrescriptionImage,
  type ImagePickSource,
} from '../services/serviceFichier';
import type { Prescription, PrescriptionInput } from '../types/modeles';
import { formatDateInput, formatDateMedium, parseDateInput, todayKey } from '../utils/utilitairesDate';

interface PrescriptionCardProps {
  prescription: Prescription;
  width: number;
  onPress: () => void;
  onDelete: () => void;
}

function PrescriptionCard({ prescription, width, onPress, onDelete }: PrescriptionCardProps) {
  return (
    <View style={[styles.cardShadow, { width }]}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: prescription.imageUri }}
            style={styles.image}
            resizeMode="cover"
          />
          <Pressable
            onPress={onDelete}
            hitSlop={6}
            style={styles.deleteOverlay}
            accessibilityRole="button"
            accessibilityLabel={`Supprimer ${prescription.title}`}
          >
            <Ionicons name="trash-outline" size={15} color={colors.white} />
          </Pressable>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {prescription.title}
          </Text>
          {prescription.doctorName ? (
            <Text style={styles.cardMeta} numberOfLines={1}>
              {prescription.doctorName}
            </Text>
          ) : null}
          {prescription.date ? (
            <Text style={styles.cardDate}>{formatDateMedium(prescription.date)}</Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

export function PrescriptionsScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = width >= 700 ? 3 : 2;
  const cardWidth = (width - spacing.lg * 2 - spacing.md * (columns - 1)) / columns;

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Prescription | null>(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [busyImage, setBusyImage] = useState(false);
  const imageLock = useRef(false);

  const [title, setTitle] = useState('Ordonnance');
  const [doctorName, setDoctorName] = useState('');
  const [dateInput, setDateInput] = useState(() => formatDateInput(todayKey()));
  const [notes, setNotes] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [pendingSavedUri, setPendingSavedUri] = useState<string | null>(null);
  const [originalImageUri, setOriginalImageUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const all = await getAllPrescriptions();
      setPrescriptions(all);
    } catch (error) {
      console.warn('[prescriptions] Erreur de chargement :', error);
      Alert.alert('Erreur', 'Impossible de charger les ordonnances.');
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
    setTitle('Ordonnance');
    setDoctorName('');
    setDateInput(formatDateInput(todayKey()));
    setNotes('');
    setImageUri(null);
    setPendingSavedUri(null);
    setOriginalImageUri(null);
    setErrors({});
    setModalVisible(true);
  };

  const openEdit = (prescription: Prescription) => {
    setEditing(prescription);
    setTitle(prescription.title);
    setDoctorName(prescription.doctorName ?? '');
    setDateInput(prescription.date ? formatDateInput(prescription.date) : '');
    setNotes(prescription.notes ?? '');
    setImageUri(prescription.imageUri);
    setPendingSavedUri(null);
    setOriginalImageUri(prescription.imageUri);
    setErrors({});
    setModalVisible(true);
  };

  const closeModal = () => {
    if (saveLock.current || imageLock.current) return;
    if (pendingSavedUri) {
      deletePrescriptionImage(pendingSavedUri);
      setPendingSavedUri(null);
    }
    setModalVisible(false);
  };

  const handlePickImage = async (source: ImagePickSource) => {
    if (imageLock.current || saveLock.current) return;
    imageLock.current = true;
    setBusyImage(true);
    try {
      const pickedUri = await pickPrescriptionImage(source);
      if (!pickedUri) return;
      const savedUri = await savePrescriptionImage(pickedUri);
      if (pendingSavedUri && pendingSavedUri !== savedUri) {
        deletePrescriptionImage(pendingSavedUri);
      }
      setPendingSavedUri(savedUri);
      setImageUri(savedUri);
      clearError('image');
    } catch (error) {
      console.warn('[prescriptions] pick image error', error);
      Alert.alert(
        'Photo impossible',
        error instanceof Error ? error.message : "Impossible de récupérer l'image."
      );
    } finally {
      imageLock.current = false;
      setBusyImage(false);
    }
  };

  const handleSave = async () => {
    if (saveLock.current || imageLock.current) return;
    const nextErrors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextErrors.title = "Le titre de l'ordonnance est obligatoire.";
    }

    let parsedDate: string | null = null;
    if (dateInput.trim()) {
      parsedDate = parseDateInput(dateInput);
      if (!parsedDate) {
        nextErrors.date = 'Date invalide. Format attendu : JJ/MM/AAAA.';
      }
    }

    if (!imageUri) {
      nextErrors.image = "Ajoutez une photo de l'ordonnance.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !imageUri) return;

    saveLock.current = true;
    setSaving(true);
    try {
      const input: PrescriptionInput = {
        title: trimmedTitle,
        doctorName: doctorName.trim() || null,
        date: parsedDate,
        imageUri,
        notes: notes.trim() || null,
      };

      if (editing) {
        const updated = await updatePrescription(editing.id, input);
        if (!updated) throw new Error('Ordonnance introuvable');
        if (originalImageUri && originalImageUri !== imageUri) {
          deletePrescriptionImage(originalImageUri);
        }
      } else {
        await createPrescription(input);
      }

      setPendingSavedUri(null);
      setModalVisible(false);
      await load();
    } catch (error) {
      console.warn('[prescriptions] save error', error);
      Alert.alert('Erreur', "Impossible d'enregistrer l'ordonnance.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const handleDelete = (prescription: Prescription) => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Confirmer la suppression ?')) return;
      void (async () => {
        try {
          await deletePrescription(prescription.id);
          deletePrescriptionImage(prescription.imageUri);
          await load();
        } catch (error) {
          console.warn('Suppression impossible :', error);
          window.alert('Impossible de supprimer cet élément.');
        }
      })();
      return;
    }
    Alert.alert(
      "Supprimer l'ordonnance",
      `Supprimer « ${prescription.title} » ? L'image sera également supprimée de l'appareil.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deletePrescription(prescription.id);
                deletePrescriptionImage(prescription.imageUri);
                await load();
              } catch (error) {
                console.warn('[prescriptions] delete error', error);
                Alert.alert('Erreur', "Impossible de supprimer l'ordonnance.");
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
        <Text style={styles.loadingText}>Chargement des ordonnances…</Text>
      </View>
    );
  }

  return (
    <>
      <FlatList
        key={`grid-${columns}`}
        style={styles.screen}
        data={prescriptions}
        keyExtractor={(item) => String(item.id)}
        numColumns={columns}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.topRow}>
            <View style={styles.topText}>
              <Text style={styles.topTitle}>Mes ordonnances</Text>
              <Text style={styles.topSubtitle}>
                {prescriptions.length} document{prescriptions.length > 1 ? 's' : ''} enregistré
                {prescriptions.length > 1 ? 's' : ''}
              </Text>
            </View>
            <Button
              title="Ajouter"
              icon="add"
              size="sm"
              onPress={openCreate}
            />
          </View>
        }
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Aucune ordonnance"
              message="Photographiez vos ordonnances ou choisissez-les dans votre galerie pour les retrouver facilement."
              actionLabel="Ajouter une ordonnance"
              actionIcon="camera-outline"
              onAction={openCreate}
            />
          </Card>
        }
        renderItem={({ item }) => (
          <PrescriptionCard
            prescription={item}
            width={cardWidth}
            onPress={() => openEdit(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
      />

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
            <Pressable
              onPress={closeModal}
              disabled={saving || busyImage}
              hitSlop={8}
            >
              <Text style={styles.modalCancel}>Annuler</Text>
            </Pressable>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {editing ? "Modifier l'ordonnance" : 'Nouvelle ordonnance'}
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
            {imageUri ? (
              <View style={styles.previewWrapper}>
                <Image
                  source={{ uri: imageUri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
                <View style={styles.previewActions}>
                  <Button
                    title="Appareil photo"
                    icon="camera-outline"
                    size="sm"
                    variant="secondary"
                    loading={busyImage}
                    disabled={busyImage || saving}
                    onPress={() => {
                      void handlePickImage('camera');
                    }}
                    style={styles.flexButton}
                  />
                  <Button
                    title="Galerie"
                    icon="images-outline"
                    size="sm"
                    variant="secondary"
                    disabled={busyImage || saving}
                    onPress={() => {
                      void handlePickImage('library');
                    }}
                    style={styles.flexButton}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons
                  name="document-text-outline"
                  size={38}
                  color={colors.primary}
                />
                <Text style={styles.placeholderTitle}>Ajoutez une photo de l&apos;ordonnance</Text>
                <Text style={styles.placeholderText}>
                  Prenez une photo nette ou choisissez une image de votre galerie.
                </Text>
                <View style={styles.placeholderButtons}>
                  <Button
                    title="Appareil photo"
                    icon="camera-outline"
                    size="sm"
                    variant="secondary"
                    loading={busyImage}
                    disabled={busyImage || saving}
                    onPress={() => {
                      void handlePickImage('camera');
                    }}
                    style={styles.flexButton}
                  />
                  <Button
                    title="Galerie"
                    icon="images-outline"
                    size="sm"
                    variant="secondary"
                    disabled={busyImage || saving}
                    onPress={() => {
                      void handlePickImage('library');
                    }}
                    style={styles.flexButton}
                  />
                </View>
              </View>
            )}
            {errors.image ? <Text style={styles.fieldError}>{errors.image}</Text> : null}

            <FormField
              label="Titre *"
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                clearError('title');
              }}
              placeholder="ex. Ordonnance cardiologue"
              error={errors.title}
            />
            <FormField
              label="Médecin prescripteur"
              value={doctorName}
              onChangeText={setDoctorName}
              placeholder="ex. Dr Martin"
            />
            <FormField
              label="Date de l'ordonnance"
              value={dateInput}
              onChangeText={(text) => {
                setDateInput(text);
                clearError('date');
              }}
              placeholder="JJ/MM/AAAA"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              error={errors.date}
            />
            <FormField
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="ex. À renouveler dans 3 mois, posologie…"
              multiline
            />

            <Button
              title={editing ? 'Enregistrer les modifications' : "Ajouter l'ordonnance"}
              icon="checkmark-circle-outline"
              size="lg"
              fullWidth
              loading={saving}
              disabled={busyImage}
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
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  gridRow: {
    gap: spacing.md,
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
    marginBottom: spacing.sm,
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
  cardShadow: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.85,
  },
  imageWrapper: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: colors.primarySoft,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  deleteOverlay: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: spacing.md,
    gap: 2,
  },
  cardTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  cardMeta: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
  },
  cardDate: {
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    fontWeight: typography.weight.semibold,
    marginTop: 2,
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
  previewWrapper: {
    marginBottom: spacing.lg,
  },
  previewImage: {
    width: '100%',
    height: 300,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  flexButton: {
    flex: 1,
  },
  imagePlaceholder: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.primaryLight,
    borderStyle: 'dashed',
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.lg,
  },
  placeholderTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  placeholderText: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    lineHeight: 19,
  },
  placeholderButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  fieldError: {
    fontSize: typography.size.xs,
    color: colors.danger,
    fontWeight: typography.weight.medium,
    marginBottom: spacing.md,
    marginTop: -spacing.sm,
  },
  modalSaveButton: {
    marginTop: spacing.sm,
  },
});
