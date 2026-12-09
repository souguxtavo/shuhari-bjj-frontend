import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canManageStudents,
  canReassignInstructor,
  computeGraduationAdvisories,
  formatBeltDuration,
  formatBeltReferenceHint,
  getInitials,
} from '../src/services/phase2-helpers.ts';

const adultWhite = {
  id: 14,
  category: 'ADULT',
  name: 'Branca',
  baseColor: 'WHITE',
  variation: 'SOLID',
  displayOrder: 14,
  minAgeYears: 16,
  minMonthsInBelt: 0,
  maxStripes: 4,
};

const adultBlue = {
  id: 15,
  category: 'ADULT',
  name: 'Azul',
  baseColor: 'BLUE',
  variation: 'SOLID',
  displayOrder: 15,
  minAgeYears: 16,
  minMonthsInBelt: 24,
  maxStripes: 4,
};

const adultBrown = {
  id: 17,
  category: 'ADULT',
  name: 'Marrom',
  baseColor: 'BROWN',
  variation: 'SOLID',
  displayOrder: 17,
  minAgeYears: 18,
  minMonthsInBelt: 12,
  maxStripes: 4,
};

const kidsYellow = {
  id: 6,
  category: 'KIDS',
  name: 'Amarela',
  baseColor: 'YELLOW',
  variation: 'SOLID',
  displayOrder: 6,
  minAgeYears: 7,
  minMonthsInBelt: 0,
  maxStripes: 4,
};

test('RBAC helpers for students and instructor reassignment', () => {
  const owner = { role: 'OWNER', isInstructor: false };
  const instructor = { role: 'INSTRUCTOR', isInstructor: true };
  const student = { role: 'STUDENT', isInstructor: false };

  assert.equal(canManageStudents(owner), true);
  assert.equal(canManageStudents(instructor), true);
  assert.equal(canManageStudents(student), false);

  assert.equal(canReassignInstructor(owner), true);
  assert.equal(canReassignInstructor(instructor), false);
  assert.equal(canReassignInstructor(student), false);
});

test('formatBeltDuration formats months and years cleanly in Portuguese', () => {
  assert.equal(formatBeltDuration(0), 'menos de 1 mês');
  assert.equal(formatBeltDuration(1), '1 mês');
  assert.equal(formatBeltDuration(8), '8 meses');
  assert.equal(formatBeltDuration(12), '1 ano');
  assert.equal(formatBeltDuration(18), '1 ano e 6 meses');
  assert.equal(formatBeltDuration(24), '2 anos');
});

test('formatBeltReferenceHint builds readable criteria string', () => {
  assert.equal(
    formatBeltReferenceHint(adultBlue),
    'Idade ref.: 16+ anos • Permanência sugerida: 2 anos • Até 4º grau',
  );
});

test('computeGraduationAdvisories warns on age and time without blocking', () => {
  const advisories = computeGraduationAdvisories({
    ageYears: 17,
    currentBelt: adultBlue,
    monthsInCurrentBelt: 6,
    targetBelt: adultBrown,
  });

  assert.equal(advisories.length, 2);
  assert.match(advisories[0], /18\+ anos/);
  assert.match(advisories[1], /2 anos/);
});

test('computeGraduationAdvisories returns empty for standard adult promotion', () => {
  const advisories = computeGraduationAdvisories({
    ageYears: 24,
    currentBelt: adultWhite,
    monthsInCurrentBelt: 10,
    targetBelt: adultBlue,
  });

  assert.deepEqual(advisories, []);
});

test('computeGraduationAdvisories warns when assigning Kids belt to an Adult', () => {
  const advisories = computeGraduationAdvisories({
    ageYears: 20,
    currentBelt: adultWhite,
    monthsInCurrentBelt: 3,
    targetBelt: kidsYellow,
  });

  assert.equal(advisories.length, 1);
  assert.match(advisories[0], /Adulto 16\+/);
});

test('getInitials extracts up to two uppercase initials', () => {
  assert.equal(getInitials('João Pereira Silva'), 'JP');
  assert.equal(getInitials('Pedro'), 'P');
  assert.equal(getInitials(''), 'SB');
});
