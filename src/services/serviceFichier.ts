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
  if (Platform.OS === 'web') {
    const response = await fetch(sourceUri);
    if (!response.ok) throw new Error('Impossible de lire l’image.');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size === 0 || blob.size > 10 * 1024 * 1024) {
      throw new Error('Choisissez une image valide de 10 Mo maximum.');
    }
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image illisible.'));
      reader.onerror = () => reject(new Error('Image illisible.'));
      reader.readAsDataURL(blob);
    });
  }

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

function validatePickedImage(asset: ImagePicker.ImagePickerAsset): string {
  if (!asset.uri || (asset.type && asset.type !== 'image') ||
      (asset.mimeType && !asset.mimeType.startsWith('image/')) ||
      (asset.fileSize !== undefined && (asset.fileSize === 0 || asset.fileSize > 10 * 1024 * 1024))) {
    throw new Error('Choisissez une image valide de 10 Mo maximum.');
  }
  return asset.uri;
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
  if (Platform.OS === 'web') {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 0.8 };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    return result.canceled || !result.assets[0] ? null : validatePickedImage(result.assets[0]);
  }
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
    return validatePickedImage(result.assets[0]);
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
  return validatePickedImage(result.assets[0]);
}
