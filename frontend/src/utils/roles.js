export const ROLE_ADMIN = "admin";
export const ROLE_SALESMAN = "salesman";
export const ROLE_PURCHASER = "purchaser";
export const ROLE_DEV_SUPER_ADMIN = "developer_super_admin";

export const isAdminOrDev = (role) => role === ROLE_ADMIN || role === ROLE_DEV_SUPER_ADMIN;
export const isDeveloperSuperAdmin = (role) => role === ROLE_DEV_SUPER_ADMIN;
