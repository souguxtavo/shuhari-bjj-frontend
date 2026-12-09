import { apiRequest } from './api';
import type {
  AssignInstructorPayload,
  GraduateStudentPayload,
  GraduationRecord,
  GraduationUpdateResponse,
  InstructorSummary,
  StudentDetail,
  StudentListFilters,
  StudentSummary,
  UpdateStudentStatusPayload,
} from '../types/api';

function buildStudentQuery(filters: StudentListFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.search && filters.search.trim().length > 0) {
    params.set('search', filters.search.trim());
  }
  if (filters.category) {
    params.set('category', filters.category);
  }
  if (filters.beltId !== undefined) {
    params.set('beltId', String(filters.beltId));
  }
  if (filters.instructorMembershipId !== undefined) {
    params.set('instructorMembershipId', String(filters.instructorMembershipId));
  }
  if (filters.pendingVerification !== undefined) {
    params.set('pendingVerification', String(filters.pendingVerification));
  }
  if (filters.includeInactive) {
    params.set('includeInactive', 'true');
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const studentService = {
  listInstructors: (accessToken: string, academyId: number) =>
    apiRequest<InstructorSummary[]>(`/academies/${academyId}/instructors`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  listStudents: (
    accessToken: string,
    academyId: number,
    filters: StudentListFilters = {},
  ) =>
    apiRequest<StudentSummary[]>(`/academies/${academyId}/students${buildStudentQuery(filters)}`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  getStudentDetail: (accessToken: string, academyId: number, membershipId: number) =>
    apiRequest<StudentDetail>(`/academies/${academyId}/students/${membershipId}`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  getStudentGraduations: (accessToken: string, academyId: number, membershipId: number) =>
    apiRequest<GraduationRecord[]>(`/academies/${academyId}/students/${membershipId}/graduations`, {
      method: 'GET',
      accessToken,
      academyId,
    }),

  graduateStudent: (
    accessToken: string,
    academyId: number,
    membershipId: number,
    payload: GraduateStudentPayload,
  ) =>
    apiRequest<GraduationUpdateResponse>(
      `/academies/${academyId}/students/${membershipId}/graduation`,
      {
        method: 'PATCH',
        accessToken,
        academyId,
        body: payload,
      },
    ),

  assignInstructor: (
    accessToken: string,
    academyId: number,
    membershipId: number,
    payload: AssignInstructorPayload,
  ) =>
    apiRequest<StudentDetail>(`/academies/${academyId}/students/${membershipId}/instructor`, {
      method: 'PATCH',
      accessToken,
      academyId,
      body: payload,
    }),

  updateStudentStatus: (
    accessToken: string,
    academyId: number,
    membershipId: number,
    payload: UpdateStudentStatusPayload,
  ) =>
    apiRequest<StudentDetail>(`/academies/${academyId}/students/${membershipId}/status`, {
      method: 'PATCH',
      accessToken,
      academyId,
      body: payload,
    }),
};
