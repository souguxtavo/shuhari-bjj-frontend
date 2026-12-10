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

export type ClassCategory = 'ALL' | 'ADULT' | 'KIDS';

export type ClassSessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export type CheckInMethod =
  | 'QR_CODE'
  | 'APP_BUTTON'
  | 'RETROACTIVE_REQUEST'
  | 'INSTRUCTOR_MANUAL';

export type CheckInStatus = 'CONFIRMED' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';

export type CheckInWindowState =
  | 'OPEN'
  | 'UPCOMING'
  | 'RETROACTIVE_ALLOWED'
  | 'CLOSED'
  | 'CANCELLED';

export type DayOfWeek =
  | 'SUNDAY'
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY';

export interface ClassSchedule {
  id: number;
  academyId: number;
  title: string;
  category: ClassCategory;
  instructorMembershipId: number;
  instructorName: string;
  daysOfWeek: DayOfWeek[];
  startTime: string;
  endTime: string;
  active: boolean;
}

export interface ClassSchedulePayload {
  title: string;
  category: ClassCategory;
  instructorMembershipId: number;
  daysOfWeek: DayOfWeek[];
  startTime: string;
  endTime: string;
}

export interface CheckInSummary {
  id: number;
  classSessionId: number;
  sessionTitle: string;
  sessionDate: string;
  sessionStartTime: string;
  sessionEndTime: string;
  studentMembershipId: number;
  studentName: string;
  studentAvatarUrl: string | null;
  studentBelt: BeltSummary | null;
  requestedByName: string;
  method: CheckInMethod;
  status: CheckInStatus;
  reviewedByName: string | null;
  reviewedAt: string | null;
  checkedInAt: string;
}

export interface ClassSessionSummary {
  id: number;
  academyId: number;
  scheduleId: number | null;
  title: string;
  category: ClassCategory;
  instructorMembershipId: number;
  instructorName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  adhoc: boolean;
  status: ClassSessionStatus;
  notes: string | null;
  checkinState: CheckInWindowState;
  confirmedCount: number;
  pendingCount: number;
  myCheckIn: CheckInSummary | null;
}

export interface ClassSessionDetail {
  session: ClassSessionSummary;
  checkIns: CheckInSummary[];
}

export interface CreateAdhocSessionPayload {
  title: string;
  category: ClassCategory;
  instructorMembershipId: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
}

export interface UpdateSessionPayload {
  title: string;
  category: ClassCategory;
  instructorMembershipId: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
}

export interface DirectCheckInPayload {
  classSessionId?: number | null;
  qrSecret?: string | null;
  studentMembershipId?: number | null;
}

export interface RetroactiveCheckInPayload {
  classSessionId: number;
  studentMembershipId?: number | null;
}

export interface CheckInActionResponse {
  outcome: 'CONFIRMED' | 'MULTIPLE_SESSIONS';
  checkIn: CheckInSummary | null;
  matchingSessions: ClassSessionSummary[];
}

export interface AcademyQrInfo {
  academyId: number;
  academyName: string;
  academyLogoUrl: string | null;
  qrSecret: string;
  qrPayload: string;
  checkinWindowBeforeMin: number;
  checkinWindowAfterMin: number;
  canRegenerate: boolean;
}

export interface AcademyDetail {
  id: number;
  publicId: string;
  name: string;
  documentType: DocumentType;
  documentNumber: string;
  phone: string;
  logoUrl: string | null;
  checkinWindowBeforeMin: number;
  checkinWindowAfterMin: number;
  canEdit: boolean;
}

export interface UpdateAcademyPayload {
  name: string;
  phone: string;
  checkinWindowBeforeMin?: number;
  checkinWindowAfterMin?: number;
}

export type ClassMediaType = 'IMAGE' | 'VIDEO';

export interface ClassMediaItem {
  id: number;
  academyId: number;
  classSessionId: number;
  sessionTitle: string;
  sessionDate: string;
  uploadedByMembershipId: number;
  uploadedByName: string;
  mediaType: ClassMediaType;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  fileSizeBytes: number;
  durationSeconds: number | null;
  caption: string | null;
  createdAt: string;
  canDelete: boolean;
}

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'ANNUAL';

export type InvoiceStatus = 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';

export type PixKeyType = 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'RANDOM';

export interface PixConfig {
  configured: boolean;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixMerchantName: string | null;
  pixMerchantCity: string | null;
}

export interface UpdatePixConfigPayload {
  pixKeyType: PixKeyType;
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
}

export interface TuitionPlan {
  id: number;
  academyId: number;
  name: string;
  amountCents: number;
  billingCycle: BillingCycle;
  defaultDueDay: number;
  active: boolean;
}

export interface TuitionPlanPayload {
  name: string;
  amountCents: number;
  billingCycle: BillingCycle;
  defaultDueDay: number;
}

export interface StudentSubscription {
  id: number;
  academyId: number;
  studentMembershipId: number;
  studentName: string;
  tuitionPlanId: number;
  planName: string;
  amountCents: number;
  billingCycle: BillingCycle;
  effectiveDueDay: number;
  customDueDay: number | null;
  startDate: string;
  active: boolean;
}

export interface AssignSubscriptionPayload {
  studentMembershipId: number;
  tuitionPlanId: number;
  customDueDay?: number | null;
  startDate?: string | null;
  generateCurrentInvoice?: boolean;
}

export interface InvoiceSummary {
  id: number;
  academyId: number;
  subscriptionId: number;
  studentMembershipId: number;
  studentName: string;
  planName: string;
  billingCycle: BillingCycle;
  referenceMonth: string;
  dueDate: string;
  amountCents: number;
  status: InvoiceStatus;
  daysOverdue: number;
  pixPayload: string | null;
  pixKey: string | null;
  pixKeyType: string | null;
  pixMerchantName: string | null;
  receiptUrl: string | null;
  receiptUploadedByName: string | null;
  paidAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface FinanceDashboardSummary {
  totalPaidCents: number;
  totalPendingCents: number;
  totalOverdueCents: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface AdminInvoicesResponse {
  referenceMonth: string;
  pixConfigured: boolean;
  summary: FinanceDashboardSummary;
  invoices: InvoiceSummary[];
}

export interface GenerateInvoicesResponse {
  referenceMonth: string;
  createdCount: number;
  overdueUpdatedCount: number;
}
