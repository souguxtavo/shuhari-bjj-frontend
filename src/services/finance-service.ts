import { apiRequest } from './api';
import type {
  AdminInvoicesResponse,
  AssignSubscriptionPayload,
  GenerateInvoicesResponse,
  InvoiceStatus,
  InvoiceSummary,
  PixConfig,
  StudentSubscription,
  TuitionPlan,
  TuitionPlanPayload,
  UpdatePixConfigPayload,
} from '../types/api';

export const pixConfigService = {
  get: (accessToken: string, academyId: number) =>
    apiRequest<PixConfig>(`/academies/${academyId}/finance/pix`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  update: (accessToken: string, academyId: number, payload: UpdatePixConfigPayload) =>
    apiRequest<PixConfig>(`/academies/${academyId}/finance/pix`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),
};

export const tuitionPlanService = {
  list: (accessToken: string, academyId: number, includeInactive = false) =>
    apiRequest<TuitionPlan[]>(
      `/academies/${academyId}/finance/plans${includeInactive ? '?includeInactive=true' : ''}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    ),

  create: (accessToken: string, academyId: number, payload: TuitionPlanPayload) =>
    apiRequest<TuitionPlan>(`/academies/${academyId}/finance/plans`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  update: (accessToken: string, academyId: number, planId: number, payload: TuitionPlanPayload) =>
    apiRequest<TuitionPlan>(`/academies/${academyId}/finance/plans/${planId}`, {
      method: 'PUT',
      accessToken,
      academyId,
      body: payload,
    }),

  deactivate: (accessToken: string, academyId: number, planId: number) =>
    apiRequest<void>(`/academies/${academyId}/finance/plans/${planId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};

export const subscriptionService = {
  list: (accessToken: string, academyId: number) =>
    apiRequest<StudentSubscription[]>(`/academies/${academyId}/finance/subscriptions`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  assign: (accessToken: string, academyId: number, payload: AssignSubscriptionPayload) =>
    apiRequest<StudentSubscription>(`/academies/${academyId}/finance/subscriptions`, {
      method: 'POST',
      accessToken,
      academyId,
      body: payload,
    }),

  deactivate: (accessToken: string, academyId: number, subscriptionId: number) =>
    apiRequest<void>(`/academies/${academyId}/finance/subscriptions/${subscriptionId}`, {
      method: 'DELETE',
      accessToken,
      academyId,
    }),
};

export const invoiceService = {
  listAdmin: (
    accessToken: string,
    academyId: number,
    filters: {
      referenceMonth?: string;
      status?: InvoiceStatus;
      studentMembershipId?: number;
    } = {},
  ) => {
    const params = new URLSearchParams();
    if (filters.referenceMonth) {
      params.set('referenceMonth', filters.referenceMonth);
    }
    if (filters.status) {
      params.set('status', filters.status);
    }
    if (filters.studentMembershipId !== undefined) {
      params.set('studentMembershipId', String(filters.studentMembershipId));
    }
    const qs = params.toString();
    return apiRequest<AdminInvoicesResponse>(
      `/academies/${academyId}/finance/invoices${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        accessToken,
        academyId,
      },
    );
  },

  generateMonth: (accessToken: string, academyId: number, referenceMonth?: string) =>
    apiRequest<GenerateInvoicesResponse>(`/academies/${academyId}/finance/invoices/generate`, {
      method: 'POST',
      accessToken,
      academyId,
      body: referenceMonth ? { referenceMonth } : {},
    }),

  listMine: (
    accessToken: string,
    academyId: number,
    studentMembershipId?: number | null,
  ) => {
    const qs =
      studentMembershipId !== undefined && studentMembershipId !== null
        ? `?studentMembershipId=${studentMembershipId}`
        : '';
    return apiRequest<InvoiceSummary[]>(`/academies/${academyId}/finance/my-invoices${qs}`, {
      method: 'GET',
      accessToken,
      academyId,
    });
  },

  uploadReceipt: (
    accessToken: string,
    academyId: number,
    invoiceId: number,
    file: { uri: string; name: string; type: string },
  ) => {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);

    return apiRequest<InvoiceSummary>(`/academies/${academyId}/invoices/${invoiceId}/receipt`, {
      method: 'POST',
      accessToken,
      academyId,
      body: formData,
      timeoutMs: 60_000,
    });
  },

  rejectReceipt: (
    accessToken: string,
    academyId: number,
    invoiceId: number,
    reason: string,
  ) =>
    apiRequest<InvoiceSummary>(`/academies/${academyId}/invoices/${invoiceId}/reject-receipt`, {
      method: 'POST',
      accessToken,
      academyId,
      body: { reason },
    }),
};
