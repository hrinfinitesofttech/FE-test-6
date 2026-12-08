/** Who may approve a quotation, and when a revision counts as approved. The server checks the same rules. */
export function canApproveQuotation(user: any): boolean {
  if (!user) return false;
  const type = String(user.roleType || user.role_type || '').toLowerCase();
  if (user.isSuperuser || user.is_superuser || type === 'super_admin' || type === 'admin') return true;
  const department = String(user.departmentName || user.department || '').toLowerCase();
  const role = String(user.roleName || user.role || '').toLowerCase();
  const inSales = /crm|sales|management/.test(department);
  const isManager = type === 'department_manager' || /manager|head|director/.test(role);
  return inSales && isManager;
}

export function isRevisionApproved(rev: any): boolean {
  return Boolean(rev?.approvedBy) && !['draft', 'internal_review', 'rejected', 'expired'].includes(String(rev?.status));
}
