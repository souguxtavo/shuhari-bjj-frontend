import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { computeImageResizeAction } from './phase4-helpers';
import { validateReceiptFile } from './phase5-helpers';

export type ReceiptSource = 'library' | 'camera' | 'pdf';

export interface PickedReceiptFile {
  uri: string;
  name: string;
  type: string;
  fileSizeBytes: number | null;
}

export interface ReceiptPickOutcome {
  status: 'picked' | 'cancelled' | 'error';
  file?: PickedReceiptFile;
  errorMessage?: string;
}

function readLocalSize(uri: string, fallback: number | null): number | null {
  try {
    const f = new File(uri);
    if (typeof f.size === 'number' && f.size > 0) {
      return f.size;
    }
  } catch {
    // Fallback to picker metadata
  }
  return fallback;
}

export async function pickAndPrepareReceipt(source: ReceiptSource): Promise<ReceiptPickOutcome> {
  if (source === 'pdf') {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (picked.canceled || !picked.assets[0]) {
      return { status: 'cancelled' };
    }

    const asset = picked.assets[0];
    const mimeType =
      asset.mimeType?.toLowerCase() ??
      (asset.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    const size = asset.size ?? readLocalSize(asset.uri, null);

    const validation = validateReceiptFile({ mimeType, fileSizeBytes: size });
    if (!validation.valid) {
      return { status: 'error', errorMessage: validation.error };
    }

    return {
      status: 'picked',
      file: {
        uri: asset.uri,
        name: asset.name || (mimeType === 'application/pdf' ? 'comprovante.pdf' : 'comprovante.jpg'),
        type: mimeType,
        fileSizeBytes: size,
      },
    };
  }

  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    return {
      status: 'error',
      errorMessage:
        source === 'camera'
          ? 'Permita o acesso à câmera para fotografar o comprovante.'
          : 'Permita o acesso à galeria para anexar o comprovante Pix.',
    };
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.85,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.85,
        });

  if (result.canceled || !result.assets[0]) {
    return { status: 'cancelled' };
  }

  const asset = result.assets[0];
  const resize = computeImageResizeAction(asset.width, asset.height, 1600);
  const compressed = await ImageManipulator.manipulateAsync(
    asset.uri,
    resize ? [{ resize }] : [],
    {
      compress: 0.75,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );

  const size = readLocalSize(compressed.uri, asset.fileSize ?? null);
  const validation = validateReceiptFile({ mimeType: 'image/jpeg', fileSizeBytes: size });
  if (!validation.valid) {
    return { status: 'error', errorMessage: validation.error };
  }

  return {
    status: 'picked',
    file: {
      uri: compressed.uri,
      name: 'comprovante-pix.jpg',
      type: 'image/jpeg',
      fileSizeBytes: size,
    },
  };
}
