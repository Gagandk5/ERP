import type { UserRole } from "@/types";

export type NavIconKey =
  | "overview"
  | "academics"
  | "people"
  | "attendance"
  | "exams"
  | "fees"
  | "audit"
  | "settings";

export interface DashboardNavItem {
  title: string;
  href: string;
  icon: NavIconKey;
  roles: readonly UserRole[];
  disabled?: boolean;
  badge?: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  principal: "Principal",
  hod: "HOD",
  faculty: "Faculty",
  accountant: "Accountant",
  student: "Student",
};

const ACADEMIC_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
]);

const PEOPLE_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "hod",
]);

const SUBJECT_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "hod",
]);

const ATTENDANCE_MARKER_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "hod",
  "faculty",
]);

const FEE_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "accountant",
]);

const EXAM_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "hod",
]);

const MARKS_ENTRY_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
  "hod",
  "faculty",
]);

const INSTITUTION_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  "super_admin",
  "principal",
]);

export function isAcademicAdminRole(role: UserRole): boolean {
  return ACADEMIC_ADMIN_ROLES.has(role);
}

export function isPeopleAdminRole(role: UserRole): boolean {
  return PEOPLE_ADMIN_ROLES.has(role);
}

export function isSubjectAdminRole(role: UserRole): boolean {
  return SUBJECT_ADMIN_ROLES.has(role);
}

export function isAttendanceMarkerRole(role: UserRole): boolean {
  return ATTENDANCE_MARKER_ROLES.has(role);
}

export function isFeeAdminRole(role: UserRole): boolean {
  return FEE_ADMIN_ROLES.has(role);
}

export function isExamAdminRole(role: UserRole): boolean {
  return EXAM_ADMIN_ROLES.has(role);
}

export function isMarksEntryRole(role: UserRole): boolean {
  return MARKS_ENTRY_ROLES.has(role);
}

export function isInstitutionAdminRole(role: UserRole): boolean {
  return INSTITUTION_ADMIN_ROLES.has(role);
}

export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  {
    title: "Overview",
    href: "/dashboard",
    icon: "overview",
    roles: ["super_admin", "principal", "hod", "faculty", "accountant", "student"],
  },
  {
    title: "Academics",
    href: "/dashboard/academics",
    icon: "academics",
    roles: ["super_admin", "principal", "hod", "faculty", "student"],
  },
  {
    title: "People",
    href: "/dashboard/people",
    icon: "people",
    roles: ["super_admin", "principal", "hod"],
  },
  {
    title: "Attendance",
    href: "/dashboard/attendance",
    icon: "attendance",
    roles: ["super_admin", "principal", "hod", "faculty", "student"],
  },
  {
    title: "Exams",
    href: "/dashboard/exams",
    icon: "exams",
    roles: ["super_admin", "principal", "hod", "faculty", "student"],
  },
  {
    title: "Fees",
    href: "/dashboard/fees",
    icon: "fees",
    roles: ["super_admin", "principal", "accountant", "student"],
  },
  {
    title: "Audit Logs",
    href: "/dashboard/audit-logs",
    icon: "audit",
    roles: ["super_admin", "principal"],
  },
  {
    title: "Settings",
    href: "/dashboard/settings",
    icon: "settings",
    roles: ["super_admin", "principal"],
  },
];

export function getNavItemsForRole(role: UserRole): DashboardNavItem[] {
  return DASHBOARD_NAV_ITEMS.filter((item) => item.roles.includes(role));
}
