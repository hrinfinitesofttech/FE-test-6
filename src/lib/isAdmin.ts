export function isAdminUser(user: any): boolean {
  const type = String(user?.roleType || user?.role_type || '').toLowerCase();
  return Boolean(user?.isSuperuser || user?.is_superuser) || type === 'super_admin' || type === 'admin';
}
