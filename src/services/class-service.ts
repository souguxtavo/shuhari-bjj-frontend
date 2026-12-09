import { apiRequest } from './api';
import type {
  AcademyDetail,
  AcademyQrInfo,
  CheckInActionResponse,
  CheckInSummary,
  ClassCategory,
  ClassSchedule,
  ClassSchedulePayload,
  ClassSessionDetail,
  ClassSessionSummary,
  CreateAdhocSessionPayload,
  DirectCheckInPayload,
  RetroactiveCheckInPayload,
  UpdateAcademyPayload,
  UpdateSessionPayload,
} from '../types/api';

export interface SessionListFilters {
  from?: string;
  to?: string;
  instructorMembershipId?: number;
  category?: ClassCategory;
  studentMembershipId?: number | null;
}

function buildSessionQuery(filters: SessionListFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.from) {
    params.set('from', filters.from);
  }
  if (filters.to) {
    params.set('to', filters.to);
  }
  if (filters.instructorMembershipId !== undefined) {
    params.set('instructorMembershipId', String(filters.instructorMembershipId));
  }
  if (filters.category && filters.category !== 'ALL') {
    params.set('category', filters.category);
  }
  if (filters.studentMembershipId !== undefined && filters.studentMembershipId !== null) {
    params.set('studentMembershipId', String(filters.studentMembershipId));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const classScheduleService = {
  create: (accessToken: string, academyId: number, payload: ClassSchedulePayload) =>
    apiRequest<ClassSchedule>(`/academies/${academyId}/class-schedules`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  list: (accessToken: string, academyId: number, includeInactive = false) =>
    apiRequest<ClassSchedule[]>(
      `/academies/${academyId}/class-schedules${includeInactive ? '?includeInactive=true' : ''}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    ),

  update: (
    accessToken: string,
    academyId: number,
    scheduleId: number,
    payload: ClassSchedulePayload,
  ) =>
    apiRequest<ClassSchedule>(`/academies/${academyId}/class-schedules/${scheduleId}`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),

  deactivate: (accessToken: string, academyId: number, scheduleId: number) =>
    apiRequest<void>(`/academies/${academyId}/class-schedules/${scheduleId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};

export const classSessionService = {
  list: (accessToken: string, academyId: number, filters: SessionListFilters = {}) =>
    apiRequest<ClassSessionSummary[]>(
      `/academies/${academyId}/sessions${buildSessionQuery(filters)}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    ),

  getDetail: (
    accessToken: string,
    academyId: number,
    sessionId: number,
    studentMembershipId?: number | null,
  ) => {
    const qs =
      studentMembershipId !== undefined && studentMembershipId !== null
        ? `?studentMembershipId=${studentMembershipId}`
        : '';
    return apiRequest<ClassSessionDetail>(`/academies/${academyId}/sessions/${sessionId}${qs}`, {
      method: 'GET',
      accessToken,
      academyId,
    });
  },

  createAdhoc: (accessToken: string, academyId: number, payload: CreateAdhocSessionPayload) =>
    apiRequest<ClassSessionSummary>(`/academies/${academyId}/sessions`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  update: (
    accessToken: string,
    academyId: number,
    sessionId: number,
    payload: UpdateSessionPayload,
  ) =>
    apiRequest<ClassSessionSummary>(`/academies/${academyId}/sessions/${sessionId}`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),

  cancel: (accessToken: string, academyId: number, sessionId: number) =>
    apiRequest<ClassSessionSummary>(`/academies/${academyId}/sessions/${sessionId}/cancel`, {
      method: 'PATCH',
      accessToken,
      academyId,
    }),
};

export const checkInService = {
  direct: (accessToken: string, academyId: number, payload: DirectCheckInPayload) =>
    apiRequest<CheckInActionResponse>(`/academies/${academyId}/check-ins`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  requestRetroactive: (
    accessToken: string,
    academyId: number,
    payload: RetroactiveCheckInPayload,
  ) =>
    apiRequest<CheckInSummary>(`/academies/${academyId}/check-ins/retroactive`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  listPending: (accessToken: string, academyId: number, onlyMine = false) =>
    apiRequest<CheckInSummary[]>(
      `/academies/${academyId}/check-ins/pending${onlyMine ? '?onlyMine=true' : ''}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    ),

  review: (accessToken: string, academyId: number, checkInId: number, approve: boolean) =>
    apiRequest<CheckInSummary>(`/academies/${academyId}/check-ins/${checkInId}/review`, {
      method: 'PATCH',
      accessToken,
      academyId,
      body: { approve },
    }),

  manual: (accessToken: string, academyId: number, sessionId: number, studentMembershipId: number) =>
    apiRequest<CheckInSummary>(`/academies/${academyId}/sessions/${sessionId}/check-ins/manual`, {
      method: 'POST',
      accessToken,
      academyId,
      body: { studentMembershipId },
    }),

  remove: (accessToken: string, academyId: number, checkInId: number) =>
    apiRequest<void>(`/academies/${academyId}/check-ins/${checkInId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};

export const academyQrService = {
  get: (accessToken: string, academyId: number) =>
    apiRequest<AcademyQrInfo>(`/academies/${academyId}/checkin-qr`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  regenerate: (accessToken: string, academyId: number) =>
    apiRequest<AcademyQrInfo>(`/academies/${academyId}/checkin-qr/regenerate`, {
      method: 'POST',
      accessToken,
      academyId,
    }),
};

export const academySettingsService = {
  get: (accessToken: string, academyId: number) =>
    apiRequest<AcademyDetail>(`/academies/${academyId}`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  update: (accessToken: string, academyId: number, payload: UpdateAcademyPayload) =>
    apiRequest<AcademyDetail>(`/academies/${academyId}`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),

  uploadLogo: (
    accessToken: string,
    academyId: number,
    file: { uri: string; name?: string; type?: string },
  ) => {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name ?? 'logo.jpg',
      type: file.type ?? 'image/jpeg',
    } as unknown as Blob);

    return apiRequest<AcademyDetail>(`/academies/${academyId}/logo`, {
      method: 'POST',
      accessToken,
      academyId,
      body: formData,
      timeoutMs: 30_000,
    });
  },
};
