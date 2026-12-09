import type { AcademyRole, BeltCategory, BeltDefinition, MembershipSummary } from '../types/api';

const INSTRUCTOR_MIN_BELT_COLORS = new Set(['BROWN', 'BLACK', 'CORAL']);

export function filterBeltsForRole(
  belts: BeltDefinition[],
  role: AcademyRole,
  ageYears: number | null = null,
): BeltDefinition[] {
  if (role === 'OWNER' || role === 'INSTRUCTOR') {
    return belts.filter(
      (b) => b.category === 'ADULT' && INSTRUCTOR_MIN_BELT_COLORS.has(b.baseColor.toUpperCase()),
    );
  }
  const category: BeltCategory = ageYears !== null && ageYears < 16 ? 'KIDS' : 'ADULT';
  return belts.filter((b) => b.category === category);
}

/**
 * Extracts and normalizes an invite code from raw user input or a shuhari:// deep link.
 * Examples:
 *  - "shu-ab12cd" -> "SHU-AB12CD"
 *  - "shuhari://join?code=SHU-AB12CD" -> "SHU-AB12CD"
 */
export function extractInviteCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return '';
  }

  const queryMatch = trimmed.match(/[?&]code=([A-Za-z0-9-]+)/i);
  if (queryMatch && queryMatch[1]) {
    return queryMatch[1].trim().toUpperCase();
  }

  return trimmed.replace(/\s+/g, '').toUpperCase();
}

/**
 * Parses either Brazilian date format (DD/MM/YYYY) or ISO (YYYY-MM-DD) into ISO YYYY-MM-DD.
 * Returns null if the input is not a valid calendar date.
 */
export function parseBirthDateToIso(input: string): string | null {
  const clean = input.trim();
  let year: number;
  let month: number;
  let day: number;

  const brMatch = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (brMatch) {
    day = Number(brMatch[1]);
    month = Number(brMatch[2]);
    year = Number(brMatch[3]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    return null;
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatIsoDateToBr(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '';
  }
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return isoDate;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function calculateAgeYears(isoBirthDate: string, referenceDate: Date = new Date()): number | null {
  const normalized = parseBirthDateToIso(isoBirthDate);
  if (!normalized) {
    return null;
  }
  const [y, m, d] = normalized.split('-').map(Number);
  let age = referenceDate.getUTCFullYear() - y;
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();
  if (refMonth < m || (refMonth === m && refDay < d)) {
    age -= 1;
  }
  return age;
}

export function resolveBeltCategoryByAge(ageYears: number): BeltCategory {
  return ageYears < 16 ? 'KIDS' : 'ADULT';
}

export function canSelfRegisterAsStudent(ageYears: number): boolean {
  return ageYears >= 14;
}

export function canDependentHaveOwnLogin(ageYears: number): boolean {
  return ageYears >= 14 && ageYears < 16;
}

export function formatRoleLabel(role: AcademyRole, isInstructor = false): string {
  switch (role) {
    case 'OWNER':
      return isInstructor ? 'Dono e Professor' : 'Dono da Academia';
    case 'INSTRUCTOR':
      return 'Professor';
    case 'STUDENT':
      return 'Aluno';
    case 'GUARDIAN':
      return 'Responsável';
  }
}

export function canManageInvites(membership: MembershipSummary | null | undefined): boolean {
  if (!membership) {
    return false;
  }
  return membership.role === 'OWNER' || membership.role === 'INSTRUCTOR' || membership.isInstructor;
}

export function getAllowedInviteRoles(membership: MembershipSummary | null | undefined): AcademyRole[] {
  if (!membership) {
    return [];
  }
  if (membership.role === 'OWNER') {
    return ['STUDENT', 'GUARDIAN', 'INSTRUCTOR'];
  }
  if (membership.role === 'INSTRUCTOR' || membership.isInstructor) {
    return ['STUDENT', 'GUARDIAN'];
  }
  return [];
}
