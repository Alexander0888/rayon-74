// The guest demo is selected separately, only when Auth has no session.
// A pending, missing or unrecognised membership grants no working access.
export function permissionsFor(role) {
  const supervisor = role === 'super_manager';
  const manager = supervisor || role === 'manager';
  const member = manager || role === 'employee';
  return {
    isMember: member,
    canReadProductHud: member,
    canReadReports: manager,
    canEdit: manager,
    canEditVisit: manager,
    canPublishVisit: supervisor,
  };
}
