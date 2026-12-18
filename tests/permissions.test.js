import test from 'node:test';
import assert from 'node:assert/strict';
import { permissionsFor } from '../src/services/permissions.js';

const staff = ['isMember', 'canReadProductHud'];
const manager = [...staff, 'canReadReports', 'canEdit', 'canEditVisit'];

for (const [role, expected] of [
  ['super_manager', [...manager, 'canPublishVisit']],
  ['manager', manager],
  ['employee', staff],
  ['admin', []],
  ['guest', []],
  [null, []],
  [undefined, []],
]) {
  test(`working permissions for ${role}`, () => {
    const access = permissionsFor(role);
    assert.deepEqual(Object.keys(access).filter((key) => access[key]).sort(), [...expected].sort());
  });
}
