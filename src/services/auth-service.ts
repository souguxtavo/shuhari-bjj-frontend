import { apiRequest } from './api';
import type {
  AuthResponse,
  CreateDependentPayload,
  CreateInvitePayload,
  DependentSummary,
  InvitePreviewResponse,
  InviteResponse,
  JoinInvitePayload,
  LoginPayload,
  MeResponse,
  RegisterInvitePayload,
  RegisterOwnerPayload,
  UpdateDependentPayload,
  UpdateProfilePayload,
  UserProfile,
} from '../types/api';

export const authService = {
  registerOwner: (payload: RegisterOwnerPayload) =>
    apiRequest<AuthResponse>('/auth/register-owner', {
      method: 'POST',
      body: payload,
    }),

  login: (payload: LoginPayload) =>
    apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
    }),

  refresh: (refreshToken: string) =>
    apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
    }),

  registerWithInvite: (payload: RegisterInvitePayload) =>
    apiRequest<AuthResponse>('/auth/register-invite', {
      method: 'POST',
      body: payload,
    }),

  joinAcademyWithInvite: (accessToken: string, payload: JoinInvitePayload) =>
    apiRequest<MeResponse>('/academies/join-invite', {
      method: 'POST',
      accessToken,
      body: payload,
    }),

  getMe: (accessToken: string) =>
    apiRequest<MeResponse>('/me', {
      method: 'GET',
      accessToken,
    }),

  updateProfile: (accessToken: string, payload: UpdateProfilePayload) =>
    apiRequest<UserProfile>('/me', {
      method: 'PUT',
      accessToken,
      body: payload,
    }),

  uploadAvatar: (
    accessToken: string,
    file: { uri: string; name?: string; type?: string },
  ) => {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name ?? 'avatar.jpg',
      type: file.type ?? 'image/jpeg',
    } as unknown as Blob);

    return apiRequest<UserProfile>('/me/avatar', {
      method: 'POST',
      accessToken,
      body: formData,
      timeoutMs: 30_000,
    });
  },
};

export const inviteService = {
  preview: (code: string) =>
    apiRequest<InvitePreviewResponse>(`/invites/${encodeURIComponent(code.trim().toUpperCase())}/preview`),

  create: (accessToken: string, academyId: number, payload: CreateInvitePayload) =>
    apiRequest<InviteResponse>(`/academies/${academyId}/invites`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  list: (accessToken: string, academyId: number) =>
    apiRequest<InviteResponse[]>(`/academies/${academyId}/invites`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  revoke: (accessToken: string, academyId: number, inviteId: number) =>
    apiRequest<void>(`/academies/${academyId}/invites/${inviteId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};

export const dependentService = {
  create: (accessToken: string, academyId: number, payload: CreateDependentPayload) =>
    apiRequest<DependentSummary>(`/academies/${academyId}/dependents`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  list: (accessToken: string, academyId: number) =>
    apiRequest<DependentSummary[]>(`/academies/${academyId}/dependents`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  update: (
    accessToken: string,
    academyId: number,
    dependentMembershipId: number,
    payload: UpdateDependentPayload,
  ) =>
    apiRequest<DependentSummary>(`/academies/${academyId}/dependents/${dependentMembershipId}`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),
};
