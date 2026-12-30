export type RoleCode =
  | 'SUPER_ADMIN'
  | 'MANAGEMENT'
  | 'PRINCIPAL'
  | 'ADMIN'
  | 'ACCOUNTS'
  | 'TEACHER'
  | 'PARENT'
  | 'STUDENT';

export const PERMISSIONS = {
  INSTITUTION_READ: 'institution.read',
  INSTITUTION_WRITE: 'institution.write',
  SUPER_ADMIN_ALL: 'super_admin.all',
  STUDENTS_READ: 'students.read',
  STUDENTS_WRITE: 'students.write',
  STUDENTS_EXPORT: 'students.export',
  PARENTS_READ: 'parents.read',
  PARENTS_WRITE: 'parents.write',
  TEACHERS_READ: 'teachers.read',
  TEACHERS_WRITE: 'teachers.write',
  ACADEMICS_READ: 'academics.read',
  ACADEMICS_WRITE: 'academics.write',
  ATTENDANCE_READ: 'attendance.read',
  ATTENDANCE_MARK: 'attendance.mark',
  LEAVE_APPLY: 'leave.apply',
  LEAVE_APPROVE: 'leave.approve',
  EXAMS_READ: 'exams.read',
  EXAMS_WRITE: 'exams.write',
  MARKS_ENTER: 'marks.enter',
  RESULTS_PUBLISH: 'results.publish',
  HOMEWORK_READ: 'homework.read',
  HOMEWORK_WRITE: 'homework.write',
  HOMEWORK_SUBMIT: 'homework.submit',
  FEES_READ: 'fees.read',
  FEES_WRITE: 'fees.write',
  PAYMENTS_INITIATE: 'payments.initiate',
  PAYMENTS_RECONCILE: 'payments.reconcile',
  REFUNDS_APPROVE: 'refunds.approve',
  COMMS_READ: 'comms.read',
  COMMS_WRITE: 'comms.write',
  ANNOUNCEMENTS_PUBLISH: 'announcements.publish',
  OPERATIONS_READ: 'operations.read',
  OPERATIONS_WRITE: 'operations.write',
  REPORTS_READ: 'reports.read',
  REPORTS_EXPORT: 'reports.export',
  AUDIT_READ: 'audit.read',
  CONSENT_MANAGE: 'consent.manage',
  AI_DRAFT: 'ai.draft',
  AI_REVIEW: 'ai.review',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  institutionId: string;
  institutionName: string;
  institutionShortName: string;
  primaryRole: RoleCode;
  roles: RoleCode[];
  permissions: string[];
  mfaEnabled: boolean;
  preferredLanguage: 'en' | 'mr';
  studentId?: string | null;
  parentId?: string | null;
  teacherId?: string | null;
  staffId?: string | null;
}

export const PRIVILEGED_ROLES: RoleCode[] = [
  'SUPER_ADMIN',
  'MANAGEMENT',
  'PRINCIPAL',
  'ADMIN',
  'ACCOUNTS',
];
