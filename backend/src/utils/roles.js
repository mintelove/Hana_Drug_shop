export const ROLE_ADMIN = "admin";
export const ROLE_SALESMAN = "salesman";
export const ROLE_PURCHASER = "purchaser";
export const ROLE_DEV_SUPER_ADMIN = "developer_super_admin";

export const STAFF_CREATABLE_ROLES = [ROLE_ADMIN, ROLE_SALESMAN, ROLE_PURCHASER];
export const ALL_VALID_ROLES = [ROLE_ADMIN, ROLE_SALESMAN, ROLE_PURCHASER, ROLE_DEV_SUPER_ADMIN];

export const isAdminOrDev = (role) => role === ROLE_ADMIN || role === ROLE_DEV_SUPER_ADMIN;
export const isDeveloperSuperAdmin = (role) => role === ROLE_DEV_SUPER_ADMIN;
