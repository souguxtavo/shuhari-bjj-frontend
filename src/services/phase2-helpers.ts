import type { BeltDefinition, MembershipSummary } from '../types/api';

export function canManageStudents(membership: MembershipSummary | null | undefined): boolean {
  if (!membership) {
    return false;
  }
  return membership.role === 'OWNER' || membership.role === 'INSTRUCTOR' || membership.isInstructor;
}

export function canReassignInstructor(membership: MembershipSummary | null | undefined): boolean {
  if (!membership) {
    return false;
  }
  return membership.role === 'OWNER';
}

export function formatBeltDuration(months: number): string {
  if (!Number.isFinite(months) || months <= 0) {
    return 'menos de 1 mês';
  }
  if (months < 12) {
    return months === 1 ? '1 mês' : `${months} meses`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  const yearPart = years === 1 ? '1 ano' : `${years} anos`;
  if (remMonths === 0) {
    return yearPart;
  }
  const monthPart = remMonths === 1 ? '1 mês' : `${remMonths} meses`;
  return `${yearPart} e ${monthPart}`;
}

export function formatBeltReferenceHint(belt: BeltDefinition): string {
  const parts: string[] = [];
  if (belt.minAgeYears > 0) {
    parts.push(`Idade ref.: ${belt.minAgeYears}+ anos`);
  } else {
    parts.push('Sem idade mínima');
  }
  if (belt.minMonthsInBelt > 0) {
    parts.push(`Permanência sugerida: ${formatBeltDuration(belt.minMonthsInBelt)}`);
  }
  parts.push(`Até ${belt.maxStripes}º grau`);
  return parts.join(' • ');
}

export interface GraduationAdvisoryInput {
  ageYears: number;
  currentBelt: BeltDefinition | null;
  monthsInCurrentBelt: number;
  targetBelt: BeltDefinition | null;
}

/**
 * Mirrors backend RF13/RN08 informative criteria advisories in real time before confirmation.
 * Advisories never block the instructor's graduation decision.
 */
export function computeGraduationAdvisories({
  ageYears,
  currentBelt,
  monthsInCurrentBelt,
  targetBelt,
}: GraduationAdvisoryInput): string[] {
  if (!targetBelt) {
    return [];
  }

  const advisories: string[] = [];

  if (ageYears < 16 && targetBelt.category === 'ADULT') {
    advisories.push(
      `Referência etária: aluno tem ${ageYears} anos (Infantil até 15 anos), mas a faixa selecionada é Adulto.`,
    );
  } else if (ageYears >= 16 && targetBelt.category === 'KIDS') {
    advisories.push(
      `Referência etária: aluno tem ${ageYears} anos (Adulto 16+), mas a faixa selecionada é Infantil.`,
    );
  }

  if (targetBelt.minAgeYears > 0 && ageYears < targetBelt.minAgeYears) {
    advisories.push(
      `Idade de referência: a faixa ${targetBelt.name} sugere ${targetBelt.minAgeYears}+ anos (aluno tem ${ageYears} anos).`,
    );
  }

  const isBeltPromotion =
    currentBelt !== null &&
    currentBelt.id !== targetBelt.id &&
    targetBelt.displayOrder > currentBelt.displayOrder;

  if (
    isBeltPromotion &&
    currentBelt.minMonthsInBelt > 0 &&
    monthsInCurrentBelt < currentBelt.minMonthsInBelt
  ) {
    advisories.push(
      `Tempo de referência: a faixa ${currentBelt.name} sugere ${formatBeltDuration(currentBelt.minMonthsInBelt)} de permanência (registrado há ${formatBeltDuration(monthsInCurrentBelt)}).`,
    );
  }

  return advisories;
}

export function getInitials(fullName: string | null | undefined): string {
  const parts = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return 'SB';
  }
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
