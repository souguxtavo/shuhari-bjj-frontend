import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculateAgeYears,
  canDependentHaveOwnLogin,
  canManageInvites,
  canSelfRegisterAsStudent,
  extractInviteCode,
  filterBeltsForRole,
  formatIsoDateToBr,
  formatRoleLabel,
  getAllowedInviteRoles,
  parseBirthDateToIso,
  resolveBeltCategoryByAge,
} from '../src/services/phase1-helpers.ts';

test('extractInviteCode normalizes raw codes and shuhari:// deep links', () => {
  assert.equal(extractInviteCode(' shu-ab12cd '), 'SHU-AB12CD');
  assert.equal(extractInviteCode('shuhari://join?code=shu-99zz11'), 'SHU-99ZZ11');
  assert.equal(extractInviteCode('https://shuhari.app/join?utm=1&code=SHU-44AA22'), 'SHU-44AA22');
  assert.equal(extractInviteCode('   '), '');
});

test('parseBirthDateToIso supports BR and ISO formats and rejects invalid calendar dates', () => {
  assert.equal(parseBirthDateToIso('05/03/2000'), '2000-03-05');
  assert.equal(parseBirthDateToIso('2012-11-29'), '2012-11-29');
  assert.equal(parseBirthDateToIso('31/02/2020'), null);
  assert.equal(parseBirthDateToIso('data-invalida'), null);
  assert.equal(formatIsoDateToBr('2000-03-05'), '05/03/2000');
});

test('age rules enforce Kids (<16) vs Adult (16+) and dependent login rules (<14 blocked, 14-15 optional)', () => {
  const ref = new Date('2026-12-09T12:00:00Z');
  assert.equal(calculateAgeYears('09/12/2017', ref), 9);
  assert.equal(calculateAgeYears('10/12/2010', ref), 15);
  assert.equal(calculateAgeYears('09/12/2010', ref), 16);

  assert.equal(resolveBeltCategoryByAge(15), 'KIDS');
  assert.equal(resolveBeltCategoryByAge(16), 'ADULT');

  assert.equal(canSelfRegisterAsStudent(13), false);
  assert.equal(canSelfRegisterAsStudent(14), true);

  assert.equal(canDependentHaveOwnLogin(13), false);
  assert.equal(canDependentHaveOwnLogin(14), true);
  assert.equal(canDependentHaveOwnLogin(15), true);
  assert.equal(canDependentHaveOwnLogin(16), false);
});

test('RBAC helpers return correct invite permissions for OWNER, INSTRUCTOR and STUDENT', () => {
  const owner = {
    membershipId: 1,
    academyId: 1,
    academyPublicId: 'pub',
    academyName: 'Shuhari',
    role: 'OWNER',
    isInstructor: true,
    status: 'ACTIVE',
    assignedInstructorMembershipId: null,
    assignedInstructorName: null,
    belt: null,
    joinedAt: '2026-01-01T00:00:00Z',
  };
  const instructor = { ...owner, role: 'INSTRUCTOR', isInstructor: true };
  const student = { ...owner, role: 'STUDENT', isInstructor: false };

  assert.equal(formatRoleLabel('OWNER', true), 'Dono e Professor');
  assert.equal(formatRoleLabel('OWNER', false), 'Dono da Academia');
  assert.equal(canManageInvites(owner), true);
  assert.equal(canManageInvites(instructor), true);
  assert.equal(canManageInvites(student), false);

  assert.deepEqual(getAllowedInviteRoles(owner), ['STUDENT', 'GUARDIAN', 'INSTRUCTOR']);
  assert.deepEqual(getAllowedInviteRoles(instructor), ['STUDENT', 'GUARDIAN']);
  assert.deepEqual(getAllowedInviteRoles(student), []);
});

test('filterBeltsForRole enforces Brown minimum belt for OWNER and INSTRUCTOR', () => {
  const sampleBelts = [
    { id: 1, category: 'KIDS', name: 'Cinza', baseColor: 'GRAY', variation: 'SOLID', displayOrder: 2, minAgeYears: 4, minMonthsInBelt: 0, maxStripes: 4 },
    { id: 2, category: 'ADULT', name: 'Branca', baseColor: 'WHITE', variation: 'SOLID', displayOrder: 14, minAgeYears: 16, minMonthsInBelt: 0, maxStripes: 4 },
    { id: 3, category: 'ADULT', name: 'Azul', baseColor: 'BLUE', variation: 'SOLID', displayOrder: 15, minAgeYears: 16, minMonthsInBelt: 24, maxStripes: 4 },
    { id: 4, category: 'ADULT', name: 'Roxa', baseColor: 'PURPLE', variation: 'SOLID', displayOrder: 16, minAgeYears: 16, minMonthsInBelt: 18, maxStripes: 4 },
    { id: 5, category: 'ADULT', name: 'Marrom', baseColor: 'BROWN', variation: 'SOLID', displayOrder: 17, minAgeYears: 18, minMonthsInBelt: 12, maxStripes: 4 },
    { id: 6, category: 'ADULT', name: 'Preta', baseColor: 'BLACK', variation: 'SOLID', displayOrder: 18, minAgeYears: 19, minMonthsInBelt: 0, maxStripes: 6 },
    { id: 7, category: 'ADULT', name: 'Coral', baseColor: 'CORAL', variation: 'SOLID', displayOrder: 19, minAgeYears: 50, minMonthsInBelt: 0, maxStripes: 8 },
  ];

  assert.deepEqual(
    filterBeltsForRole(sampleBelts, 'INSTRUCTOR', 30).map((b) => b.baseColor),
    ['BROWN', 'BLACK', 'CORAL'],
  );
  assert.deepEqual(
    filterBeltsForRole(sampleBelts, 'OWNER', 35).map((b) => b.baseColor),
    ['BROWN', 'BLACK', 'CORAL'],
  );
  assert.deepEqual(
    filterBeltsForRole(sampleBelts, 'STUDENT', 20).map((b) => b.baseColor),
    ['WHITE', 'BLUE', 'PURPLE', 'BROWN', 'BLACK', 'CORAL'],
  );
  assert.deepEqual(
    filterBeltsForRole(sampleBelts, 'STUDENT', 10).map((b) => b.baseColor),
    ['GRAY'],
  );
});
