export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
  timestamp?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

export type BeltCategory = 'KIDS' | 'ADULT';

export type BeltVariation = 'SOLID' | 'WHITE_STRIPE' | 'BLACK_STRIPE';

export interface BeltDefinition {
  id: number;
  category: BeltCategory;
  name: string;
  baseColor: string;
  variation: BeltVariation;
  displayOrder: number;
  minAgeYears: number;
  minMonthsInBelt: number;
  maxStripes: number;
}

export type DocumentType = 'CPF' | 'CNPJ';

export type AcademyRole = 'OWNER' | 'INSTRUCTOR' | 'STUDENT' | 'GUARDIAN';

export type MembershipStatus = 'ACTIVE' | 'INACTIVE';

export type ThemePreference = 'SYSTEM' | 'DARK' | 'LIGHT';

export interface BeltSummary {
  id: number;
  category: BeltCategory;
  name: string;
  baseColor: string;
  variation: BeltVariation;
  stripes: number;
  verifiedByInstructor: boolean;
}

export interface UserProfile {
  id: number;
  publicId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  birthDate: string;
  avatarUrl: string | null;
  canLogin: boolean;
  themePreference: ThemePreference;
}

export interface MembershipSummary {
  membershipId: number;
  academyId: number;
  academyPublicId: string;
  academyName: string;
  role: AcademyRole;
  isInstructor: boolean;
  status: MembershipStatus;
  assignedInstructorMembershipId: number | null;
  assignedInstructorName: string | null;
  belt: BeltSummary | null;
  joinedAt: string;
}

export interface DependentSummary {
  guardianLinkId: number;
  membershipId: number;
  academyId: number;
  academyName: string;
  userId: number;
  fullName: string;
  birthDate: string;
  avatarUrl: string | null;
  canLogin: boolean;
  relationship: string | null;
  belt: BeltSummary | null;
  assignedInstructorName: string | null;
}

export interface MeResponse {
  user: UserProfile;
  memberships: MembershipSummary[];
  dependents: DependentSummary[];
}

export interface AuthResponse extends MeResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterOwnerPayload {
  academyName: string;
  documentType: DocumentType;
  documentNumber: string;
  academyPhone: string;
  fullName: string;
  email: string;
  phone: string;
  birthDate: string;
  password: string;
  isInstructor: boolean;
  initialBeltId?: number | null;
  initialStripes?: number | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterInvitePayload {
  inviteCode: string;
  fullName: string;
  email: string;
  phone: string;
  birthDate: string;
  password: string;
  initialBeltId?: number | null;
  initialStripes?: number | null;
}

export interface JoinInvitePayload {
  inviteCode: string;
  initialBeltId?: number | null;
  initialStripes?: number | null;
}

export interface UpdateProfilePayload {
  fullName: string;
  phone?: string | null;
  birthDate: string;
  themePreference?: ThemePreference;
  currentPassword?: string;
  newPassword?: string;
}

export interface CreateInvitePayload {
  targetRole: AcademyRole;
  expiresInDays?: number;
  maxUses?: number | null;
}

export interface InviteResponse {
  id: number;
  academyId: number;
  academyName: string;
  code: string;
  targetRole: AcademyRole;
  createdByName: string;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string;
  revokedAt: string | null;
  usable: boolean;
  deepLink: string;
}

export interface InvitePreviewResponse {
  code: string;
  academyId: number;
  academyName: string;
  targetRole: AcademyRole;
  inviterName: string;
  expiresAt: string;
  usable: boolean;
}

export interface CreateDependentPayload {
  fullName: string;
  birthDate: string;
  relationship?: string;
  initialBeltId?: number | null;
  initialStripes?: number | null;
  enableOwnLogin: boolean;
  email?: string;
  password?: string;
}

export interface UpdateDependentPayload {
  fullName: string;
  birthDate: string;
  relationship?: string;
}

export interface InstructorSummary {
  membershipId: number;
  userId: number;
  fullName: string;
  avatarUrl: string | null;
  role: AcademyRole;
  belt: BeltSummary | null;
}

export interface GuardianContact {
  userId: number;
  fullName: string;
  phone: string | null;
  relationship: string;
}

export interface StudentSummary {
  membershipId: number;
  userId: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  birthDate: string;
  ageYears: number;
  ageCategory: BeltCategory;
  avatarUrl: string | null;
  canLogin: boolean;
  status: MembershipStatus;
  assignedInstructorMembershipId: number | null;
  assignedInstructorName: string | null;
  belt: BeltSummary | null;
  guardians: GuardianContact[];
  joinedAt: string;
}

export interface GraduationRecord {
  id: number;
  beltId: number;
  beltCategory: BeltCategory;
  beltName: string;
  beltBaseColor: string;
  beltVariation: BeltVariation;
  stripes: number;
  promotedByMembershipId: number | null;
  promotedByName: string | null;
  notes: string | null;
  graduatedAt: string;
  createdAt: string;
}

export interface StudentDetail extends StudentSummary {
  currentBeltSince: string;
  monthsInCurrentBelt: number;
  graduationHistory: GraduationRecord[];
}

export interface GraduateStudentPayload {
  beltId: number;
  stripes: number;
  graduatedAt?: string | null;
  notes?: string | null;
}

export interface GraduationUpdateResponse {
  student: StudentDetail;
  advisories: string[];
}

export interface AssignInstructorPayload {
  instructorMembershipId: number | null;
}

export interface UpdateStudentStatusPayload {
  status: MembershipStatus;
}

export interface StudentListFilters {
  search?: string;
  category?: BeltCategory;
  beltId?: number;
  instructorMembershipId?: number;
  pendingVerification?: boolean;
  includeInactive?: boolean;
}
