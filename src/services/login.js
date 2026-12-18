// Auth uses email identifiers. Short names use a non-deliverable address,
// independent of the member's role. Existing email logins work until renamed.
export function loginEmail(value) {
  const login = value.trim();
  if (login.includes('@')) return login;
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(login)) return null;
  return `${login.toLowerCase()}@login.rayon74.invalid`;
}
