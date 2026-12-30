import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';

@ApiTags('Analytics, Audit Logs & Human-in-the-Loop AI Studio')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('management-dashboard')
  @RequirePermissions(PERMISSIONS.REPORTS_READ)
  async managementDashboard(@CurrentUser() user: AuthUser) {
    const inst = user.institutionId;
    const [
      totalStudents,
      totalTeachers,
      totalStaff,
      classes,
      attendanceRecords,
      ledgers,
      admissions,
      pendingLeaves,
      pendingCerts,
      reportCards,
      teacherAssignments,
      recentMessagesCount,
    ] = await Promise.all([
      this.prisma.student.count({ where: { institutionId: inst, deletedAt: null, isActive: true } }),
      this.prisma.teacher.count({ where: { institutionId: inst, deletedAt: null, isActive: true } }),
      this.prisma.staff.count({ where: { institutionId: inst, deletedAt: null, isActive: true } }),
      this.prisma.schoolClass.findMany({
        where: { institutionId: inst },
        include: {
          divisions: {
            include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
          },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({ where: { institutionId: inst }, select: { status: true } }),
      this.prisma.studentFeeLedger.findMany({ where: { institutionId: inst } }),
      this.prisma.admission.findMany({ where: { institutionId: inst }, select: { status: true } }),
      this.prisma.leaveRequest.count({ where: { institutionId: inst, status: 'PENDING' } }),
      this.prisma.certificate.count({ where: { institutionId: inst, status: 'REQUESTED' } }),
      this.prisma.reportCard.findMany({
        where: { institutionId: inst, publishedAt: { not: null } },
        select: { percentage: true, resultStatus: true },
      }),
      this.prisma.teacher.findMany({
        where: { institutionId: inst, deletedAt: null },
        include: { _count: { select: { assignments: true, timetables: true } } },
      }),
      this.prisma.message.count({ where: { conversation: { institutionId: inst } } }),
    ]);

    const attTotal = attendanceRecords.length;
    const attPresent = attendanceRecords.filter((r) => ['PRESENT', 'LATE', 'EXCUSED'].includes(r.status)).length;
    const attendanceRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 1000) / 10 : 100;

    const feeBilled = ledgers.reduce((s, l) => s + Number(l.totalAmount), 0);
    const feeCollected = ledgers.reduce((s, l) => s + Number(l.paidAmount), 0);
    const feeOutstanding = Math.max(0, feeBilled - feeCollected);
    const collectionRate = feeBilled > 0 ? Math.round((feeCollected / feeBilled) * 1000) / 10 : 0;

    const avgExamScore =
      reportCards.length > 0
        ? Math.round((reportCards.reduce((s, r) => s + r.percentage, 0) / reportCards.length) * 10) / 10
        : 0;
    const passRate =
      reportCards.length > 0
        ? Math.round((reportCards.filter((r) => r.resultStatus === 'PASS').length / reportCards.length) * 1000) / 10
        : 0;

    const classStrength = classes.map((c) => ({
      classId: c.id,
      className: c.name,
      level: c.level,
      students: c.divisions.reduce((sum, d) => sum + d._count.enrollments, 0),
    }));

    const admissionFunnel = admissions.reduce((acc: Record<string, number>, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    }, {});

    return {
      kpis: {
        totalStudents,
        totalTeachers,
        totalStaff,
        attendanceRate,
        feeBilled,
        feeCollected,
        feeOutstanding,
        collectionRate,
        avgExamScore,
        passRate,
        recentMessagesCount,
        pendingTasks: pendingLeaves + pendingCerts,
        pendingLeaves,
        pendingCertificates: pendingCerts,
      },
      classStrength,
      admissionFunnel,
      teacherWorkload: teacherAssignments.map((t) => ({
        id: t.id,
        name: t.fullName,
        department: t.department || 'General',
        subjectAssignments: t._count.assignments,
        weeklyPeriods: t._count.timetables,
      })),
    };
  }

  @Get('audit-logs')
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  async listAuditLogs(@CurrentUser() user: AuthUser, @Query('limit') limit = '50') {
    return this.prisma.auditLog.findMany({
      where: { institutionId: user.institutionId },
      include: { actor: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Number(limit) || 50),
    });
  }

  @Get('dev-console')
  @RequirePermissions(PERMISSIONS.SUPER_ADMIN_ALL)
  async devConsole() {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    const [
      institutions,
      users,
      activeSessions,
      students,
      parents,
      teachers,
      staff,
      enrollments,
      attendanceSessions,
      attendanceRecords,
      examinations,
      marks,
      reportCards,
      ledgers,
      payments,
      paymentTxns,
      receipts,
      notifications,
      messages,
      consentRecords,
      auditLogsCount,
      roles,
      recentAuditLogs,
      recentPayments,
      recentNotifications,
      activeSessionList,
      tenants,
    ] = await Promise.all([
      this.prisma.institution.count(),
      this.prisma.user.count(),
      this.prisma.session.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      this.prisma.student.count(),
      this.prisma.parent.count(),
      this.prisma.teacher.count(),
      this.prisma.staff.count(),
      this.prisma.classEnrollment.count(),
      this.prisma.attendanceSession.count(),
      this.prisma.attendanceRecord.count(),
      this.prisma.examination.count(),
      this.prisma.mark.count(),
      this.prisma.reportCard.count(),
      this.prisma.studentFeeLedger.count(),
      this.prisma.payment.count(),
      this.prisma.paymentTransaction.count(),
      this.prisma.receipt.count(),
      this.prisma.notification.count(),
      this.prisma.message.count(),
      this.prisma.consentRecord.count(),
      this.prisma.auditLog.count(),
      this.prisma.role.findMany({
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.auditLog.findMany({
        include: { actor: { select: { fullName: true, email: true } }, institution: { select: { code: true } } },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      this.prisma.paymentTransaction.findMany({
        include: { payment: { include: { student: { select: { fullName: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.notification.findMany({
        include: { user: { select: { email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.session.findMany({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        include: { user: { select: { email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.institution.findMany({
        include: { _count: { select: { students: true, teachers: true, users: true, classes: true, auditLogs: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const mem = process.memoryUsage();
    return {
      runtime: {
        status: 'HEALTHY',
        nodeVersion: process.version,
        platform: process.platform,
        uptimeSeconds: Math.round(process.uptime()),
        dbLatencyMs,
        memoryRssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        paymentMode: process.env.PAYMENT_MODE || 'TEST_MODE',
        notificationsMode: process.env.NOTIFICATIONS_MODE || 'LOGGED_SIMULATION',
        storageDriver: process.env.STORAGE_DRIVER || 'local',
        env: process.env.NODE_ENV || 'development',
        swaggerPath: '/api/docs',
      },
      tableCounts: {
        institutions,
        users,
        activeSessions,
        students,
        parents,
        teachers,
        staff,
        enrollments,
        attendanceSessions,
        attendanceRecords,
        examinations,
        marks,
        reportCards,
        ledgers,
        payments,
        paymentTxns,
        receipts,
        notifications,
        messages,
        consentRecords,
        auditLogsCount,
      },
      tenants,
      roles: roles.map((r) => ({
        code: r.code,
        name: r.name,
        userCount: r._count.users,
        permissions: r.permissions.map((p) => p.permission.code).sort(),
      })),
      recentAuditLogs,
      recentPayments,
      recentNotifications,
      activeSessions: activeSessionList.map((s) => ({
        id: s.id,
        userEmail: s.user.email,
        userName: s.user.fullName,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
      })),
      endpoints: [
        { method: 'GET', path: '/api/v1/health', auth: 'Public', desc: 'Service & PostgreSQL liveness check' },
        { method: 'POST', path: '/api/v1/auth/login', auth: 'Public', desc: 'JWT + refresh session + TOTP MFA authentication' },
        { method: 'GET', path: '/api/v1/people/students/my-children', auth: 'PARENT', desc: 'Parent-scoped sibling wards list' },
        { method: 'POST', path: '/api/v1/attendance/sessions', auth: 'TEACHER/ADMIN', desc: 'Upsert daily register + audit corrections + alerts' },
        { method: 'POST', path: '/api/v1/exams/:examId/publish', auth: 'ADMIN/PRINCIPAL', desc: 'Generate report cards & notify guardians' },
        { method: 'POST', path: '/api/v1/finance/payments/initiate', auth: 'PARENT/ACCOUNTS', desc: 'Create idempotent TEST_RAZORPAY order' },
        { method: 'POST', path: '/api/v1/finance/payments/verify', auth: 'PARENT/ACCOUNTS', desc: 'HMAC-SHA256 verification + immutable receipt' },
        { method: 'GET', path: '/api/v1/analytics/management-dashboard', auth: 'reports.read', desc: 'Live executive KPIs & chart series' },
        { method: 'GET', path: '/api/v1/analytics/dev-console', auth: 'SUPER_ADMIN', desc: 'Runtime telemetry, DB counts, RBAC matrix, logs' },
        { method: 'GET', path: '/api/v1/institution/tenants', auth: 'SUPER_ADMIN', desc: 'Multi-tenant SaaS institution registry' },
      ],
    };
  }

  @Delete('dev-console/sessions/:sessionId')
  @RequirePermissions(PERMISSIONS.SUPER_ADMIN_ALL)
  async revokeAnySession(@CurrentUser() user: AuthUser, @Param('sessionId') sessionId: string) {
    await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'SESSION_FORCE_REVOKED',
      entityType: 'Session',
      entityId: sessionId,
    });
    return { revoked: true };
  }

  @Get('export/students-csv')
  @RequirePermissions(PERMISSIONS.STUDENTS_EXPORT)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="students-export.csv"')
  async exportStudentsCsv(@CurrentUser() user: AuthUser) {
    const students = await this.prisma.student.findMany({
      where: { institutionId: user.institutionId, deletedAt: null },
      include: { enrollments: { where: { status: 'ACTIVE' }, include: { division: { include: { schoolClass: true } } } } },
      orderBy: { admissionNo: 'asc' },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'BULK_STUDENT_EXPORT_CSV',
      entityType: 'Student',
      metadata: { count: students.length },
    });
    const header = 'AdmissionNo,FullName,Gender,Class,Division,Status\n';
    const rows = students
      .map((s) => {
        const e = s.enrollments[0];
        return `${s.admissionNo},"${s.fullName}",${s.gender},"${e?.division.schoolClass.name ?? ''}","${e?.division.name ?? ''}",${s.isActive ? 'ACTIVE' : 'INACTIVE'}`;
      })
      .join('\n');
    return header + rows;
  }

  // Optional Human-in-the-Loop AI Studio (draft-only; NEVER mutates marks, fees, or discipline)
  @Get('ai/drafts')
  @RequirePermissions(PERMISSIONS.AI_DRAFT)
  async listDrafts(@CurrentUser() user: AuthUser) {
    return this.prisma.aiDraft.findMany({
      where: { institutionId: user.institutionId },
      include: {
        author: { select: { fullName: true } },
        reviewer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('ai/draft')
  @RequirePermissions(PERMISSIONS.AI_DRAFT)
  async createDraft(@CurrentUser() user: AuthUser, @Body() body: { draftType: string; prompt: string }) {
    const inst = await this.prisma.institution.findUnique({ where: { id: user.institutionId } });
    const kpiData = await this.managementDashboard(user).catch(() => null);
    let outputText = '';

    if (body.draftType === 'CIRCULAR' || body.draftType === 'ANNOUNCEMENT') {
      outputText = [
        `${inst?.name ?? 'SchoolOS Institution'}`,
        `CIRCULAR — DRAFT (REQUIRES HUMAN REVIEW BEFORE PUBLICATION)`,
        ``,
        `Subject: ${body.prompt}`,
        ``,
        `Dear Parents, Students, and Staff,`,
        ``,
        `This notice is regarding: ${body.prompt}.`,
        `Kindly take note of the schedule and guidelines shared by the respective Class Teacher / Department Office. For any clarification, please reach out through the Parent-Teacher Messaging portal during school hours (Mon–Fri, 8:15 AM – 3:00 PM).`,
        ``,
        `Warm regards,`,
        `Principal's Office`,
        `${inst?.shortName ?? 'SchoolOS'}`,
      ].join('\n');
    } else if (body.draftType === 'REPORT_QUERY') {
      outputText = [
        `READ-ONLY INSTITUTIONAL SUMMARY (Generated from Live PostgreSQL Metrics):`,
        `- Active Students: ${kpiData?.kpis.totalStudents ?? 0}`,
        `- Active Teachers: ${kpiData?.kpis.totalTeachers ?? 0}`,
        `- Attendance Rate: ${kpiData?.kpis.attendanceRate ?? 0}%`,
        `- Fee Collection Rate: ${kpiData?.kpis.collectionRate ?? 0}% (Collected: INR ${(kpiData?.kpis.feeCollected ?? 0).toLocaleString('en-IN')} / Outstanding: INR ${(kpiData?.kpis.feeOutstanding ?? 0).toLocaleString('en-IN')})`,
        `- Average Published Exam Score: ${kpiData?.kpis.avgExamScore ?? 0}% (Pass Rate: ${kpiData?.kpis.passRate ?? 0}%)`,
        `- Pending Admin Tasks: ${kpiData?.kpis.pendingTasks ?? 0}`,
        ``,
        `Note: Query "${body.prompt}" is answered read-only. AI never alters marks, fees, or disciplinary records.`,
      ].join('\n');
    } else {
      outputText = [
        `PROGRESS SUMMARY DRAFT (Human Review Required):`,
        `Context: ${body.prompt}`,
        ``,
        `Suggested teacher remark: The student demonstrates consistent effort and active participation. Regular revision of core concepts and timely completion of homework/practical journals will further strengthen upcoming examination readiness.`,
      ].join('\n');
    }

    const draft = await this.prisma.aiDraft.create({
      data: {
        institutionId: user.institutionId,
        draftType: body.draftType || 'CIRCULAR',
        prompt: body.prompt,
        outputText,
        status: 'DRAFT',
        authorId: user.id,
      },
    });
    return draft;
  }

  @Patch('ai/drafts/:id/review')
  @RequirePermissions(PERMISSIONS.AI_REVIEW)
  async reviewDraft(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED'; outputText?: string },
  ) {
    return this.prisma.aiDraft.update({
      where: { id },
      data: {
        status: body.status,
        ...(body.outputText ? { outputText: body.outputText } : {}),
        reviewerId: user.id,
        reviewedAt: new Date(),
      },
    });
  }
}
