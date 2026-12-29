/** Who may approve a quotation, maker-checker self-approval guard, and when a revision counts as approved. The server checks the same rules. */
function isTopManagement(department: string): boolean {
  const dept = department.trim().toLowerCase();
  return [
    'management',
    'top management',
    'executive',
    'director',
    'directors',
    'admin',
    'administration',
    'founder',
    'owner',
  ].includes(dept);
}

export function canApproveQuotation(user: any): boolean {
  if (!user) return false;
  const type = String(user.roleType || user.role_type || '').toLowerCase();
  if (user.isSuperuser || user.is_superuser || type === 'super_admin' || type === 'admin') return true;
  const department = String(user.departmentName || user.department || '').toLowerCase();
  const role = String(user.roleName || user.role || '').toLowerCase();
  const inSales = /crm|sales/.test(department) || isTopManagement(department);
  const isManager = type === 'department_manager' || /manager|head|director/.test(role);
  return inSales && isManager;
}

export function isSelfQuotation(user: any, quotation: any, rev?: any): boolean {
  if (!user || !quotation) return false;
  const uid = String(user.id || '').trim();
  const uname = String(user.username || '').trim().toLowerCase();
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim().toLowerCase() || String(user.name || '').trim().toLowerCase();
  const names = new Set([uname, full].filter(Boolean));
  const spId = String(quotation.salesPersonId || quotation.sales_person_id || '').trim();
  if (uid && spId && spId === uid) return true;
  const spName = String(quotation.salesPersonName || quotation.sales_person_name || '').trim().toLowerCase();
  if (spName && names.has(spName)) return true;
  if (rev) {
    for (const key of ['preparedBy', 'prepared_by', 'createdBy', 'created_by']) {
      const val = String(rev[key] || '').trim().toLowerCase();
      if (val && names.has(val)) return true;
    }
  }
  return false;
}

export function isRevisionApproved(rev: any): boolean {
  return Boolean(rev?.approvedBy) && !['draft', 'internal_review', 'rejected', 'expired'].includes(String(rev?.status));
}
