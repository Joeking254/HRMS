export const USER_ROLES = [
  "user",
  "admin",
  "hr_admin",
  "dept_manager",
  "employee",
  "finance",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const isUserRole = (value: unknown): value is UserRole =>
  typeof value === "string" &&
  (USER_ROLES as readonly string[]).includes(value);

export const getRoleHomePath = (role: UserRole): string => {
  if (role === "finance") return "/payments";
  if (role === "dept_manager") return "/employees";
  if (role === "employee" || role === "user") return "/attendance";
  return "/dashboard";
};

export const resolveRoleHomePath = (role: unknown): string => {
  if (isUserRole(role)) {
    return getRoleHomePath(role);
  }
  return "/dashboard";
};
