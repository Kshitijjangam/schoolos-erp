import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationCategory } from '@prisma/client';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { NotificationDispatcherService } from '../../common/notifications.service';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Learning, Homework & Assignments')
@ApiBearerAuth()
@Controller('learning')
export class LearningController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rel: RelationshipService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  @Get('homework')
  async listHomework(
    @CurrentUser() user: AuthUser,
    @Query('divisionId') divisionId?: string,
    @Query('studentId') studentId?: string,
  ) {
    let targetDivisionId = divisionId;
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      const enr = await this.prisma.classEnrollment.findFirst({
        where: { studentId, status: 'ACTIVE' },
      });
      targetDivisionId = enr?.divisionId;
    } else if (!targetDivisionId && user.roles.includes('STUDENT') && user.studentId) {
      const enr = await this.prisma.classEnrollment.findFirst({
        where: { studentId: user.studentId, status: 'ACTIVE' },
      });
      targetDivisionId = enr?.divisionId;
    } else if (!targetDivisionId && user.roles.includes('PARENT')) {
      const ids = await this.rel.getLinkedStudentIds(user);
      const enrs = await this.prisma.classEnrollment.findMany({
        where: { studentId: { in: ids }, status: 'ACTIVE' },
        select: { divisionId: true },
      });
      return this.prisma.homework.findMany({
        where: {
          institutionId: user.institutionId,
          divisionId: { in: enrs.map((e) => e.divisionId) },
        },
        include: { subject: true, division: { include: { schoolClass: true } }, teacher: { select: { id: true, fullName: true } } },
        orderBy: { dueDate: 'desc' },
      });
    }

    return this.prisma.homework.findMany({
      where: {
        institutionId: user.institutionId,
        ...(targetDivisionId ? { divisionId: targetDivisionId } : {}),
        ...(user.roles.includes('TEACHER') && !this.rel.isPrivilegedStaff(user) && !targetDivisionId
          ? { teacherId: user.teacherId || undefined }
          : {}),
      },
      include: { subject: true, division: { include: { schoolClass: true } }, teacher: { select: { id: true, fullName: true } } },
      orderBy: { dueDate: 'desc' },
    });
  }

  @Post('homework')
  @RequirePermissions(PERMISSIONS.HOMEWORK_WRITE)
  async createHomework(@CurrentUser() user: AuthUser, @Body() body: any) {
    await this.rel.assertTeacherAssignedToDivision(user, body.divisionId, body.subjectId);
    let teacherId = user.teacherId;
    if (!teacherId) {
      const t = await this.prisma.teacher.findFirst({ where: { institutionId: user.institutionId } });
      if (!t) throw new BadRequestException('No teacher found');
      teacherId = t.id;
    }
    const hw = await this.prisma.homework.create({
      data: {
        institutionId: user.institutionId,
        divisionId: body.divisionId,
        subjectId: body.subjectId,
        teacherId,
        title: body.title,
        description: body.description,
        dueDate: new Date(body.dueDate),
      },
      include: { subject: true, division: { include: { schoolClass: true } } },
    });

    // Notify enrolled students and their guardians
    const enrollments = await this.prisma.classEnrollment.findMany({
      where: { divisionId: body.divisionId, status: 'ACTIVE' },
      include: { student: { select: { id: true, userId: true } } },
    });
    for (const enr of enrollments) {
      await this.notifications.notifyStudentGuardians(user.institutionId, enr.student.id, {
        category: NotificationCategory.INFO,
        eventKey: 'HOMEWORK_POSTED',
        dedupKey: `hw:${hw.id}:${enr.student.id}`,
        title: `New Homework: ${hw.subject.name}`,
        body: `${hw.title} (Due ${hw.dueDate.toISOString().slice(0, 10)})`,
        linkUrl: '/parent?tab=homework',
      });
      if (enr.student.userId) {
        await this.notifications.dispatch({
          institutionId: user.institutionId,
          userId: enr.student.userId,
          category: NotificationCategory.INFO,
          eventKey: 'HOMEWORK_POSTED',
          dedupKey: `hw-st:${hw.id}:${enr.student.id}`,
          title: `New Homework: ${hw.subject.name}`,
          body: `${hw.title} (Due ${hw.dueDate.toISOString().slice(0, 10)})`,
          linkUrl: '/student?tab=homework',
        });
      }
    }
    return hw;
  }

  @Get('assignments')
  async listAssignments(@CurrentUser() user: AuthUser, @Query('divisionId') divisionId?: string) {
    let filterDivision = divisionId;
    if (!filterDivision && user.roles.includes('STUDENT') && user.studentId) {
      const enr = await this.prisma.classEnrollment.findFirst({ where: { studentId: user.studentId, status: 'ACTIVE' } });
      filterDivision = enr?.divisionId;
    }
    return this.prisma.assignment.findMany({
      where: {
        institutionId: user.institutionId,
        ...(filterDivision ? { divisionId: filterDivision } : {}),
      },
      include: {
        subject: true,
        division: { include: { schoolClass: true } },
        teacher: { select: { id: true, fullName: true } },
        submissions: user.roles.includes('STUDENT') && user.studentId
          ? { where: { studentId: user.studentId } }
          : { include: { student: { select: { id: true, fullName: true, admissionNo: true } } } },
      },
      orderBy: { dueDate: 'desc' },
    });
  }

  @Post('assignments')
  @RequirePermissions(PERMISSIONS.HOMEWORK_WRITE)
  async createAssignment(@CurrentUser() user: AuthUser, @Body() body: any) {
    await this.rel.assertTeacherAssignedToDivision(user, body.divisionId, body.subjectId);
    const teacherId =
      user.teacherId ||
      (await this.prisma.teacher.findFirstOrThrow({ where: { institutionId: user.institutionId } })).id;
    return this.prisma.assignment.create({
      data: {
        institutionId: user.institutionId,
        divisionId: body.divisionId,
        subjectId: body.subjectId,
        teacherId,
        title: body.title,
        instructions: body.instructions,
        maxMarks: Number(body.maxMarks || 20),
        dueDate: new Date(body.dueDate),
      },
    });
  }

  @Post('assignments/:id/submit')
  async submitAssignment(
    @CurrentUser() user: AuthUser,
    @Param('id') assignmentId: string,
    @Body() body: any,
  ) {
    const studentId = body.studentId || user.studentId;
    if (!studentId) throw new BadRequestException('studentId is required');
    await this.rel.assertCanAccessStudent(user, studentId);
    return this.prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      update: {
        contentText: body.contentText || null,
        fileUrl: body.fileUrl || null,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
      create: {
        assignmentId,
        studentId,
        contentText: body.contentText || null,
        fileUrl: body.fileUrl || null,
        status: 'SUBMITTED',
      },
    });
  }

  @Patch('submissions/:id/evaluate')
  @RequirePermissions(PERMISSIONS.HOMEWORK_WRITE)
  async evaluateSubmission(@Param('id') id: string, @Body() body: any) {
    return this.prisma.submission.update({
      where: { id },
      data: {
        marks: body.marks !== undefined ? Number(body.marks) : null,
        feedback: body.feedback || null,
        status: 'EVALUATED',
        evaluatedAt: new Date(),
      },
    });
  }

  @Get('resources')
  async listResources(@CurrentUser() user: AuthUser, @Query('subjectId') subjectId?: string) {
    return this.prisma.learningResource.findMany({
      where: {
        institutionId: user.institutionId,
        ...(subjectId ? { subjectId } : {}),
      },
      include: { subject: true, teacher: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('resources')
  @RequirePermissions(PERMISSIONS.HOMEWORK_WRITE)
  async createResource(@CurrentUser() user: AuthUser, @Body() body: any) {
    const teacherId =
      user.teacherId ||
      (await this.prisma.teacher.findFirstOrThrow({ where: { institutionId: user.institutionId } })).id;
    return this.prisma.learningResource.create({
      data: {
        institutionId: user.institutionId,
        subjectId: body.subjectId,
        teacherId,
        title: body.title,
        resourceType: body.resourceType || 'NOTES',
        description: body.description || null,
        url: body.url,
      },
    });
  }
}
