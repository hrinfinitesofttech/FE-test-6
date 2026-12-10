// The company's own admins (directors/owners): shown under Users, never as staff in Employee Master.
export const isCompanyAdmin = (e: any) =>
  ['super_admin', 'admin'].includes(e?.roleType || e?.role_type) || !!(e?.isFamilyMember || e?.is_family_member);

export const isErpUser = (e: any) => !!(e?.erpLogin || e?.erp_login) || isCompanyAdmin(e);
