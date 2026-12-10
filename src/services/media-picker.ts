import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';

import {
  IMAGE_COMPRESS_QUALITY,
  THUMBNAIL_COMPRESS_QUALITY,
  THUMBNAIL_MAX_WIDTH,
  computeImageResizeAction,
  normalizePickerDurationSeconds,
  resolveMediaFileName,
  resolveMediaMimeType,
  validateSelectedMedia,
} from './phase4-helpers';
import type { ClassMediaType } from '../types/api';

export interface PreparedClassMedia {
  mediaType: ClassMediaType;
  file: {
    uri: string;
    name: string;
    type: string;
  };
  thumbnail: {
    uri: string;
    name: string;
    type: string;
  } | null;
  previewUri: string;
  fileSizeBytes: number | null;
  durationSeconds: number | null;
  warning?: string;
}

export type MediaPickSource = 'library' | 'camera';

export interface MediaPickOutcome {
  status: 'picked' | 'cancelled' | 'error';
  media?: PreparedClassMedia;
  errorMessage?: string;
}

async function ensurePermission(source: MediaPickSource): Promise<boolean> {
  if (source === 'camera') {
    const res = await ImagePicker.requestCameraPermissionsAsync();
    return res.granted;
  }
  const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return res.granted;
}

function estimateLocalFileSize(uri: string, fallback: number | null): number | null {
  try {
    const localFile = new File(uri);
    if (typeof localFile.size === 'number' && localFile.size > 0) {
      return localFile.size;
    }
  } catch {
    // Fallback to asset.fileSize if file stat is unavailable
  }
  return fallback;
}

async function generateVideoThumbnail(videoUri: string): Promise<PreparedClassMedia['thumbnail']> {
  try {
    const rawThumb = await VideoThumbnails.getThumbnailAsync(videoUri, {
      time: 500,
      quality: 0.8,
    });
    const resize = computeImageResizeAction(rawThumb.width, rawThumb.height, THUMBNAIL_MAX_WIDTH);
    const manipulated = await ImageManipulator.manipulateAsync(
      rawThumb.uri,
      resize ? [{ resize }] : [],
      {
        compress: THUMBNAIL_COMPRESS_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      },
    );
    return {
      uri: manipulated.uri,
      name: 'video-thumb.jpg',
      type: 'image/jpeg',
    };
  } catch {
    return null;
  }
}

export async function pickAndPrepareClassMedia(
  kind: ClassMediaType,
  source: MediaPickSource,
): Promise<MediaPickOutcome> {
  const granted = await ensurePermission(source);
  if (!granted) {
    return {
      status: 'error',
      errorMessage:
        source === 'camera'
          ? 'Permita o acesso à câmera para capturar fotos ou vídeos da aula.'
          : 'Permita o acesso à galeria para selecionar fotos ou vídeos da aula.',
    };
  }

  const pickerOptions: ImagePicker.ImagePickerOptions =
    kind === 'IMAGE'
      ? {
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.9,
        }
      : {
          mediaTypes: ['videos'],
          allowsEditing: false,
          videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
          videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
          videoMaxDuration: 180,
        };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);

  if (result.canceled || !result.assets[0]) {
    return { status: 'cancelled' };
  }

  const asset = result.assets[0];

  if (kind === 'IMAGE') {
    const resize = computeImageResizeAction(asset.width, asset.height);
    const compressed = await ImageManipulator.manipulateAsync(
      asset.uri,
      resize ? [{ resize }] : [],
      {
        compress: IMAGE_COMPRESS_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      },
    );

    const compressedSize = estimateLocalFileSize(compressed.uri, asset.fileSize ?? null);
    const validation = validateSelectedMedia({
      mediaType: 'IMAGE',
      fileSizeBytes: compressedSize,
    });

    if (!validation.valid) {
      return {
        status: 'error',
        errorMessage: validation.error,
      };
    }

    return {
      status: 'picked',
      media: {
        mediaType: 'IMAGE',
        file: {
          uri: compressed.uri,
          name: 'class-photo.jpg',
          type: 'image/jpeg',
        },
        thumbnail: null,
        previewUri: compressed.uri,
        fileSizeBytes: compressedSize,
        durationSeconds: null,
      },
    };
  }

  // VIDEO
  const durationSeconds = normalizePickerDurationSeconds(asset.duration);
  const videoSize = asset.fileSize ?? estimateLocalFileSize(asset.uri, null);
  const validation = validateSelectedMedia({
    mediaType: 'VIDEO',
    fileSizeBytes: videoSize,
    durationSeconds,
  });

  if (!validation.valid) {
    return {
      status: 'error',
      errorMessage: validation.error,
    };
  }

  const mimeType = resolveMediaMimeType(asset.mimeType, asset.fileName ?? asset.uri, 'VIDEO');
  const fileName = resolveMediaFileName(asset.fileName ?? asset.uri, 'VIDEO', mimeType);
  const thumbnail = await generateVideoThumbnail(asset.uri);

  return {
    status: 'picked',
    media: {
      mediaType: 'VIDEO',
      file: {
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      },
      thumbnail,
      previewUri: thumbnail?.uri ?? asset.uri,
      fileSizeBytes: videoSize,
      durationSeconds,
      warning: validation.warning,
    },
  };
}
