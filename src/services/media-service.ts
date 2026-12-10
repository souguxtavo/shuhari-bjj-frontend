import { apiRequest } from './api';
import type { ClassMediaItem, ClassMediaType } from '../types/api';

export interface UploadClassMediaPayload {
  file: {
    uri: string;
    name: string;
    type: string;
  };
  thumbnail?: {
    uri: string;
    name: string;
    type: string;
  } | null;
  caption?: string | null;
  durationSeconds?: number | null;
}

export interface MediaFeedFilters {
  type?: ClassMediaType;
  limit?: number;
}

export const classMediaService = {
  listBySession: (accessToken: string, academyId: number, sessionId: number) =>
    apiRequest<ClassMediaItem[]>(`/academies/${academyId}/sessions/${sessionId}/media`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  listFeed: (accessToken: string, academyId: number, filters: MediaFeedFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.type) {
      params.set('type', filters.type);
    }
    if (filters.limit !== undefined) {
      params.set('limit', String(filters.limit));
    }
    const qs = params.toString();
    return apiRequest<ClassMediaItem[]>(
      `/academies/${academyId}/media${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    );
  },

  upload: (
    accessToken: string,
    academyId: number,
    sessionId: number,
    payload: UploadClassMediaPayload,
  ) => {
    const formData = new FormData();
    formData.append('file', {
      uri: payload.file.uri,
      name: payload.file.name,
      type: payload.file.type,
    } as unknown as Blob);

    if (payload.thumbnail) {
      formData.append('thumbnail', {
        uri: payload.thumbnail.uri,
        name: payload.thumbnail.name,
        type: payload.thumbnail.type,
      } as unknown as Blob);
    }

    const trimmedCaption = payload.caption?.trim();
    if (trimmedCaption) {
      formData.append('caption', trimmedCaption);
    }

    if (
      payload.durationSeconds !== undefined &&
      payload.durationSeconds !== null &&
      Number.isFinite(payload.durationSeconds)
    ) {
      formData.append('durationSeconds', String(Math.round(payload.durationSeconds)));
    }

    return apiRequest<ClassMediaItem>(`/academies/${academyId}/sessions/${sessionId}/media`, {
      method: 'POST',
      accessToken,
      academyId,
      body: formData,
      timeoutMs: 120_000,
    });
  },

  remove: (accessToken: string, academyId: number, sessionId: number, mediaId: number) =>
    apiRequest<void>(`/academies/${academyId}/sessions/${sessionId}/media/${mediaId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};
