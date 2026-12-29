import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const PRESCRIPTIONS_FOLDER = 'prescriptions';

function getPrescriptionsDirectory(): Directory {
  const directory = new Directory(Paths.document, PRESCRIPTIONS_FOLDER);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

/**
 * Copie l'image choisie dans le dossier documents de l'application
 * et retourne l'URI locale définitive.
 */
export async function savePrescriptionImage(sourceUri: string): Promise<string> {
  if (Platform.OS === 'web') return sourceUri;

  const directory = getPrescriptionsDirectory();
  const source = new File(sourceUri);
  const extension = source.extension || '.jpg';
  const filename = `ordonnance_${Date.now()}_${Math.floor(Math.random() * 10_000)}${extension}`;
  const destination = new File(directory, filename);

  await source.copy(destination);
  return destination.uri;
}

/** Supprime le fichier image d'une ordonnance s'il existe encore. */
export function deletePrescriptionImage(imageUri: string): void {
  if (Platform.OS === 'web' || !imageUri) return;
  try {
    const file = new File(imageUri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('[files] Suppression image impossible :', error);
  }
}

export type ImagePickSource = 'camera' | 'library';

/**
 * Ouvre l'appareil photo ou la galerie et retourne l'URI temporaire de l'image.
 * Retourne null si l'utilisateur annule. Lève une Error avec un message
 * lisible si la permission est refusée ou si l'ouverture échoue.
 */
export async function pickPrescriptionImage(
  source: ImagePickSource
): Promise<string | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(
        "L'accès à l'appareil photo est requis pour photographier une ordonnance. Autorisez-le dans les réglages."
      );
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return null;
    return result.assets[0].uri;
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      "L'accès à la galerie est requis pour choisir une ordonnance. Autorisez-le dans les réglages."
    );
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
  });
  if (result.canceled || !result.assets[0]) return null;
  return result.assets[0].uri;
}
