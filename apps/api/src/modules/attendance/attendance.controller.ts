import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AttendanceSessionType, AttendanceStatus, NotificationCategory } from '@prisma/client';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { NotificationDispatcherService } from '../../common/notifications.service';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Attendance & Leave')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  @Get('roster/:divisionId')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_MARK)
  async getRoster(
    @CurrentUser() user: AuthUser,
    @Param('divisionId') divisionId: string,
    @Query('date') dateStr?: string,
    @Query('sessionType') sessionType: AttendanceSessionType = 'DAILY',
    @Query('subjectKey') subjectKey = 'DAILY',
  ) {
    await this.rel.assertTeacherAssignedToDivision(user, divisionId);
    const targetDate = dateStr ? new Date(dateStr) : new Date();
    const dateOnly = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate()));

    const enrollments = await this.prisma.classEnrollment.findMany({
      where: { institutionId: user.institutionId, divisionId, status: 'ACTIVE' },
      include: { student: { select: { id: true, fullName: true, admissionNo: true } } },
      orderBy: [{ rollNumber: 'asc' }, { student: { fullName: 'asc' } }],
    });

    const existingSession = await this.prisma.attendanceSession.findUnique({
      where: {
        divisionId_date_sessionType_subjectKey: {
          divisionId,
          date: dateOnly,
          sessionType,
          subjectKey,
        },
      },
      include: { records: true },
    });

    const recordMap = new Map(existingSession?.records.map((r) => [r.studentId, r]) ?? []);
    return {
      sessionId: existingSession?.id ?? null,
      date: dateOnly.toISOString().slice(0, 10),
      sessionType,
      subjectKey,
      roster: enrollments.map((e) => ({
        studentId: e.student.id,
        fullName: e.student.fullName,
        admissionNo: e.student.admissionNo,
        rollNumber: e.rollNumber,
        status: recordMap.get(e.student.id)?.status ?? 'PRESENT',
        remarks: recordMap.get(e.student.id)?.remarks ?? '',
      })),
    };
  }

  @Post('sessions')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_MARK)
  async markAttendance(@CurrentUser() user: AuthUser, @Body() body: any) {
    const { divisionId, date, sessionType = 'DAILY', subjectKey = 'DAILY', records, correctionReason } = body;
    if (!divisionId || !date || !Array.isArray(records) || records.length === 0) {
      throw new BadRequestException('divisionId, date, and non-empty records array are required');
    }
    await this.rel.assertTeacherAssignedToDivision(
      user,
      divisionId,
      subjectKey !== 'DAILY' ? subjectKey : undefined,
    );

    const targetDate = new Date(date);
    const dateOnly = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate()));

    let markedByTeacherId = user.teacherId;
    if (!markedByTeacherId) {
      const anyTeacher = await this.prisma.teacher.findFirst({ where: { institutionId: user.institutionId } });
      if (!anyTeacher) throw new BadRequestException('No teacher profile available to stamp session');
      markedByTeacherId = anyTeacher.id;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.attendanceSession.findUnique({
        where: {
          divisionId_date_sessionType_subjectKey: {
            divisionId,
            date: dateOnly,
            sessionType,
            subjectKey,
          },
        },
        include: { records: true },
      });

      const session =
        existing ??
        (await tx.attendanceSession.create({
          data: {
            institutionId: user.institutionId,
            divisionId,
            date: dateOnly,
            sessionType,
            subjectKey,
            markedById: markedByTeacherId!,
            notes: body.notes || null,
          },
        }));

      const priorMap = new Map(existing?.records.map((r) => [r.studentId, r]) ?? []);
      const corrections: any[] = [];
      const savedRecords: any[] = [];

      for (const item of records) {
        const prior = priorMap.get(item.studentId);
        const status = item.status as AttendanceStatus;
        if (prior && prior.status !== status) {
          corrections.push({
            studentId: item.studentId,
            from: prior.status,
            to: status,
            reason: correctionReason || 'Teacher correction',
          });
        }
        const rec = await tx.attendanceRecord.upsert({
          where: {
            attendanceSessionId_studentId: {
              attendanceSessionId: session.id,
              studentId: item.studentId,
            },
          },
          update: {
            status,
            remarks: item.remarks || null,
            ...(prior && prior.status !== status
              ? { correctedByUserId: user.id, correctionReason: correctionReason || 'Updated register' }
              : {}),
          },
          create: {
            institutionId: user.institutionId,
            attendanceSessionId: session.id,
            studentId: item.studentId,
            status,
            remarks: item.remarks || null,
          },
        });
        savedRecords.push(rec);
      }
      return { session, savedRecords, isCorrection: Boolean(existing), corrections };
    });

    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: result.isCorrection ? 'ATTENDANCE_CORRECTED' : 'ATTENDANCE_MARKED',
      entityType: 'AttendanceSession',
      entityId: result.session.id,
      metadata: {
        divisionId,
        date: dateOnly.toISOString().slice(0, 10),
        count: result.savedRecords.length,
        corrections: result.corrections,
      },
    });

    // Notify guardians for ABSENT or LATE marks with dedup keys
    const dateLabel = dateOnly.toISOString().slice(0, 10);
    for (const rec of result.savedRecords) {
      if (rec.status === 'ABSENT' || rec.status === 'LATE') {
        const student = await this.prisma.student.findUnique({
          where: { id: rec.studentId },
          select: { fullName: true },
        });
        await this.notifications.notifyStudentGuardians(user.institutionId, rec.studentId, {
          category: rec.status === 'ABSENT' ? NotificationCategory.WARNING : NotificationCategory.INFO,
          eventKey: rec.status === 'ABSENT' ? 'STUDENT_ABSENT' : 'STUDENT_LATE',
          dedupKey: `att:${result.session.id}:${rec.studentId}:${rec.status}`,
          title: rec.status === 'ABSENT' ? 'Absence Alert' : 'Late Arrival Notice',
          body: `${student?.fullName ?? 'Your ward'} was marked ${rec.status} on ${dateLabel}.`,
          linkUrl: '/parent?tab=attendance',
        });
      }
    }

    const summary = result.savedRecords.reduce(
      (acc: Record<string, number>, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      { TOTAL: result.savedRecords.length },
    );
    return { sessionId: result.session.id, date: dateLabel, isCorrection: result.isCorrection, summary };
  }

  @Get('student/:studentId')
  async studentAttendance(@CurrentUser() user: AuthUser, @Param('studentId') studentId: string) {
    await this.rel.assertCanAccessStudent(user, studentId);
    const records = await this.prisma.attendanceRecord.findMany({
      where: { institutionId: user.institutionId, studentId },
      include: {
        attendanceSession: {
          select: { date: true, sessionType: true, subjectKey: true },
        },
      },
      orderBy: { attendanceSession: { date: 'desc' } },
      take: 120,
    });

    const total = records.length;
    const present = records.filter((r) => r.status === 'PRESENT').length;
    const late = records.filter((r) => r.status === 'LATE').length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const excused = records.filter((r) => r.status === 'EXCUSED').length;
    const percentage = total > 0 ? Math.round(((present + late + excused) / total) * 1000) / 10 : 100;

    return {
      summary: { total, present, late, absent, excused, percentage },
      records: records.map((r) => ({
        id: r.id,
        date: r.attendanceSession.date.toISOString().slice(0, 10),
        sessionType: r.attendanceSession.sessionType,
        subjectKey: r.attendanceSession.subjectKey,
        status: r.status,
        remarks: r.remarks,
      })),
    };
  }

  @Get('leaves')
  async listLeaves(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    const where: any = { institutionId: user.institutionId };
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      where.studentId = studentId;
    } else if (user.roles.includes('PARENT')) {
      where.studentId = { in: await this.rel.getLinkedStudentIds(user) };
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      where.studentId = user.studentId;
    } else if (user.roles.includes('TEACHER') && !this.rel.isPrivilegedStaff(user)) {
      where.OR = [
        { teacherId: user.teacherId },
        { student: { enrollments: { some: { division: { classTeacherId: user.teacherId } } } } },
      ];
    }
    return this.prisma.leaveRequest.findMany({
      where,
      include: {
        student: { select: { id: true, fullName: true, admissionNo: true } },
        teacher: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('leaves')
  async applyLeave(@CurrentUser() user: AuthUser, @Body() body: any) {
    if (body.studentId) {
      await this.rel.assertCanAccessStudent(user, body.studentId);
    }
    const leave = await this.prisma.leaveRequest.create({
      data: {
        institutionId: user.institutionId,
        studentId: body.studentId || null,
        teacherId: !body.studentId && user.teacherId ? user.teacherId : null,
        requestedById: user.id,
        fromDate: new Date(body.fromDate),
        toDate: new Date(body.toDate),
        reason: body.reason,
        status: 'PENDING',
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'LEAVE_APPLIED',
      entityType: 'LeaveRequest',
      entityId: leave.id,
    });
    return leave;
  }

  @Patch('leaves/:id')
  @RequirePermissions(PERMISSIONS.LEAVE_APPROVE)
  async reviewLeave(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    const leave = await this.prisma.leaveRequest.update({
      where: { id },
      data: {
        status: body.status,
        reviewRemarks: body.reviewRemarks || null,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });
    if (leave.studentId) {
      await this.notifications.notifyStudentGuardians(user.institutionId, leave.studentId, {
        category: leave.status === 'APPROVED' ? NotificationCategory.SUCCESS : NotificationCategory.INFO,
        eventKey: 'LEAVE_STATUS_UPDATED',
        title: `Leave Request ${leave.status}`,
        body: `Leave from ${leave.fromDate.toISOString().slice(0, 10)} to ${leave.toDate.toISOString().slice(0, 10)} was ${leave.status.toLowerCase()}.`,
        linkUrl: '/parent?tab=attendance',
      });
    }
    return leave;
  }
}
