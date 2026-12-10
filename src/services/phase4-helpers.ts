export const MAX_IMAGE_WIDTH = 1920;
export const IMAGE_COMPRESS_QUALITY = 0.78;
export const THUMBNAIL_MAX_WIDTH = 720;
export const THUMBNAIL_COMPRESS_QUALITY = 0.7;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const RECOMMENDED_MAX_VIDEO_SECONDS = 180;
export const MAX_CAPTION_LENGTH = 300;

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return '0 KB';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function formatMediaDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * expo-image-picker returns video duration in milliseconds on iOS and Android.
 */
export function normalizePickerDurationSeconds(rawDurationMs: number | null | undefined): number | null {
  if (rawDurationMs === null || rawDurationMs === undefined || !Number.isFinite(rawDurationMs) || rawDurationMs <= 0) {
    return null;
  }
  return Math.max(1, Math.round(rawDurationMs / 1000));
}

export function computeImageResizeAction(
  width: number | null | undefined,
  height: number | null | undefined,
  maxDimension = MAX_IMAGE_WIDTH,
): { width: number } | { height: number } | null {
  if (!width || !height || width <= 0 || height <= 0) {
    return { width: maxDimension };
  }
  if (width <= maxDimension && height <= maxDimension) {
    return null;
  }
  if (width >= height) {
    return { width: maxDimension };
  }
  return { height: maxDimension };
}

export interface MediaValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
}

export function validateSelectedMedia(input: {
  mediaType: 'IMAGE' | 'VIDEO';
  fileSizeBytes?: number | null;
  durationSeconds?: number | null;
}): MediaValidationResult {
  const { mediaType, fileSizeBytes, durationSeconds } = input;

  if (mediaType === 'IMAGE') {
    if (typeof fileSizeBytes === 'number' && fileSizeBytes > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: `A foto tem ${formatFileSize(fileSizeBytes)} e excede o limite máximo de 5 MB.`,
      };
    }
    return { valid: true };
  }

  if (typeof fileSizeBytes === 'number' && fileSizeBytes > MAX_VIDEO_BYTES) {
    return {
      valid: false,
      error: `O vídeo tem ${formatFileSize(fileSizeBytes)} e excede o limite de 50 MB. Tente recortar um trecho menor.`,
    };
  }

  if (typeof durationSeconds === 'number' && durationSeconds > RECOMMENDED_MAX_VIDEO_SECONDS) {
    return {
      valid: true,
      warning: `Vídeo com ${formatMediaDuration(durationSeconds)}. Recomendamos até 3:00 para carregamento rápido no tatame.`,
    };
  }

  return { valid: true };
}

export function resolveMediaMimeType(
  assetMimeType: string | null | undefined,
  uriOrName: string | null | undefined,
  mediaType: 'IMAGE' | 'VIDEO',
): string {
  const cleaned = assetMimeType?.split(';')[0]?.trim().toLowerCase();
  if (cleaned && cleaned !== 'application/octet-stream') {
    if (cleaned === 'image/jpg') {
      return 'image/jpeg';
    }
    return cleaned;
  }

  const lower = (uriOrName ?? '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';

  return mediaType === 'VIDEO' ? 'video/mp4' : 'image/jpeg';
}

export function resolveMediaFileName(
  uri: string,
  mediaType: 'IMAGE' | 'VIDEO',
  mimeType: string,
): string {
  const segment = uri.split('/').pop()?.split('?')[0];
  if (segment && segment.includes('.')) {
    return segment;
  }
  const ext =
    mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
        ? 'webp'
        : mimeType === 'video/quicktime'
          ? 'mov'
          : mimeType === 'video/webm'
            ? 'webm'
            : mediaType === 'VIDEO'
              ? 'mp4'
              : 'jpg';
  return `${mediaType === 'VIDEO' ? 'class-video' : 'class-photo'}.${ext}`;
}
