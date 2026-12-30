import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Academics & Junior College')
@ApiBearerAuth()
@Controller('academics')
export class AcademicsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
  ) {}

  @Get('streams')
  async listStreams(@CurrentUser() user: AuthUser) {
    return this.prisma.stream.findMany({ where: { institutionId: user.institutionId } });
  }

  @Post('streams')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createStream(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.stream.create({
      data: {
        institutionId: user.institutionId,
        code: body.code.toUpperCase(),
        name: body.name,
        description: body.description,
      },
    });
  }

  @Get('classes')
  async listClasses(@CurrentUser() user: AuthUser, @Query('level') level?: string) {
    return this.prisma.schoolClass.findMany({
      where: {
        institutionId: user.institutionId,
        ...(level ? { level: level as any } : {}),
      },
      include: {
        stream: true,
        divisions: {
          include: {
            classTeacher: { select: { id: true, fullName: true } },
            _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
          },
          orderBy: { name: 'asc' },
        },
        subjects: { orderBy: { name: 'asc' } },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('classes')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createClass(@CurrentUser() user: AuthUser, @Body() body: any) {
    const cls = await this.prisma.schoolClass.create({
      data: {
        institutionId: user.institutionId,
        code: body.code.toUpperCase(),
        name: body.name,
        level: body.level,
        streamId: body.streamId || null,
        sortOrder: Number(body.sortOrder || 1),
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'CLASS_CREATED',
      entityType: 'SchoolClass',
      entityId: cls.id,
      metadata: { code: cls.code, name: cls.name },
    });
    return cls;
  }

  @Post('classes/:classId/divisions')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createDivision(
    @CurrentUser() user: AuthUser,
    @Param('classId') classId: string,
    @Body() body: any,
  ) {
    return this.prisma.division.create({
      data: {
        institutionId: user.institutionId,
        classId,
        name: body.name.toUpperCase(),
        capacity: Number(body.capacity || 45),
        roomNumber: body.roomNumber || null,
        classTeacherId: body.classTeacherId || null,
      },
    });
  }

  @Get('subjects')
  async listSubjects(@CurrentUser() user: AuthUser, @Query('classId') classId?: string) {
    return this.prisma.subject.findMany({
      where: {
        institutionId: user.institutionId,
        ...(classId ? { classId } : {}),
      },
      include: { schoolClass: true },
      orderBy: { name: 'asc' },
    });
  }

  @Post('subjects')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createSubject(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.subject.create({
      data: {
        institutionId: user.institutionId,
        classId: body.classId,
        code: body.code.toUpperCase(),
        name: body.name,
        subjectType: body.subjectType || 'THEORY',
        isOptional: Boolean(body.isOptional),
        maxTheoryMarks: Number(body.maxTheoryMarks ?? 100),
        maxPracticalMarks: Number(body.maxPracticalMarks ?? 0),
        passingMarks: Number(body.passingMarks ?? 35),
      },
    });
  }

  @Post('enrollments')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async enrollStudent(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.classEnrollment.upsert({
      where: {
        academicYearId_studentId: {
          academicYearId: body.academicYearId,
          studentId: body.studentId,
        },
      },
      update: {
        divisionId: body.divisionId,
        rollNumber: body.rollNumber || null,
        electivesJson: body.electivesJson || null,
        status: 'ACTIVE',
      },
      create: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        divisionId: body.divisionId,
        studentId: body.studentId,
        rollNumber: body.rollNumber || null,
        electivesJson: body.electivesJson || null,
      },
    });
  }

  @Get('teacher-assignments')
  async listAssignments(@CurrentUser() user: AuthUser, @Query('teacherId') teacherId?: string) {
    const filterTeacher =
      user.roles.includes('TEACHER') && !this.rel.isPrivilegedStaff(user)
        ? user.teacherId || undefined
        : teacherId;
    return this.prisma.teacherAssignment.findMany({
      where: {
        institutionId: user.institutionId,
        ...(filterTeacher ? { teacherId: filterTeacher } : {}),
      },
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true } },
        division: {
          include: {
            schoolClass: { include: { stream: true } },
            _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
          },
        },
        subject: true,
        academicYear: true,
      },
    });
  }

  @Post('teacher-assignments')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async assignTeacher(@CurrentUser() user: AuthUser, @Body() body: any) {
    const rec = await this.prisma.teacherAssignment.upsert({
      where: {
        academicYearId_teacherId_divisionId_subjectId: {
          academicYearId: body.academicYearId,
          teacherId: body.teacherId,
          divisionId: body.divisionId,
          subjectId: body.subjectId,
        },
      },
      update: { isClassTeacher: Boolean(body.isClassTeacher) },
      create: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        teacherId: body.teacherId,
        divisionId: body.divisionId,
        subjectId: body.subjectId,
        isClassTeacher: Boolean(body.isClassTeacher),
      },
    });
    if (body.isClassTeacher) {
      await this.prisma.division.update({
        where: { id: body.divisionId },
        data: { classTeacherId: body.teacherId },
      });
    }
    return rec;
  }

  @Get('timetable')
  async getTimetable(
    @CurrentUser() user: AuthUser,
    @Query('divisionId') divisionId?: string,
    @Query('teacherId') teacherId?: string,
  ) {
    return this.prisma.timetableSlot.findMany({
      where: {
        institutionId: user.institutionId,
        ...(divisionId ? { divisionId } : {}),
        ...(teacherId ? { teacherId } : {}),
      },
      include: {
        subject: true,
        teacher: { select: { id: true, fullName: true } },
        division: { include: { schoolClass: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
    });
  }

  @Post('timetable')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async upsertTimetableSlot(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.timetableSlot.upsert({
      where: {
        divisionId_dayOfWeek_periodNumber: {
          divisionId: body.divisionId,
          dayOfWeek: Number(body.dayOfWeek),
          periodNumber: Number(body.periodNumber),
        },
      },
      update: {
        subjectId: body.subjectId,
        teacherId: body.teacherId,
        startTime: body.startTime,
        endTime: body.endTime,
        room: body.room || null,
        isPractical: Boolean(body.isPractical),
      },
      create: {
        institutionId: user.institutionId,
        divisionId: body.divisionId,
        subjectId: body.subjectId,
        teacherId: body.teacherId,
        dayOfWeek: Number(body.dayOfWeek),
        periodNumber: Number(body.periodNumber),
        startTime: body.startTime,
        endTime: body.endTime,
        room: body.room || null,
        isPractical: Boolean(body.isPractical),
      },
    });
  }

  // ---------------- JUNIOR COLLEGE (FYJC / SYJC SCIENCE) ----------------
  @Get('junior-college/batches')
  async listPracticalBatches(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
    }
    return this.prisma.practicalBatch.findMany({
      where: {
        institutionId: user.institutionId,
        ...(studentId ? { students: { some: { studentId } } } : {}),
      },
      include: {
        division: { include: { schoolClass: true } },
        subject: true,
        students: { include: { student: { select: { id: true, fullName: true, admissionNo: true } } } },
        journals: {
          ...(studentId ? { where: { studentId } } : {}),
          orderBy: { experimentNo: 'asc' },
        },
      },
    });
  }

  @Post('junior-college/batches')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createPracticalBatch(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.practicalBatch.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        divisionId: body.divisionId,
        subjectId: body.subjectId,
        name: body.name,
        labRoom: body.labRoom || null,
        dayOfWeek: body.dayOfWeek ? Number(body.dayOfWeek) : null,
        timeSlot: body.timeSlot || null,
      },
    });
  }

  @Patch('junior-college/journals/:id')
  async updateJournal(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    const journal = await this.prisma.practicalJournal.findUniqueOrThrow({ where: { id } });
    await this.rel.assertCanAccessStudent(user, journal.studentId);
    const isTeacherOrAdmin =
      this.rel.isPrivilegedStaff(user) || user.roles.includes('TEACHER');
    return this.prisma.practicalJournal.update({
      where: { id },
      data: {
        status: isTeacherOrAdmin && body.status ? body.status : 'SUBMITTED',
        submittedAt: journal.submittedAt ?? new Date(),
        ...(isTeacherOrAdmin && body.status === 'CERTIFIED' ? { certifiedAt: new Date() } : {}),
        ...(isTeacherOrAdmin && body.marks !== undefined ? { marks: Number(body.marks) } : {}),
        ...(isTeacherOrAdmin && body.remarks !== undefined ? { remarks: body.remarks } : {}),
      },
    });
  }

  @Get('junior-college/hsc-records')
  async listHscRecords(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      studentId = user.studentId;
    } else if (user.roles.includes('PARENT')) {
      const ids = await this.rel.getLinkedStudentIds(user);
      return this.prisma.hscRecord.findMany({
        where: { institutionId: user.institutionId, studentId: { in: ids } },
        include: { student: { select: { id: true, fullName: true, admissionNo: true } }, academicYear: true },
      });
    }
    return this.prisma.hscRecord.findMany({
      where: {
        institutionId: user.institutionId,
        ...(studentId ? { studentId } : {}),
      },
      include: { student: { select: { id: true, fullName: true, admissionNo: true } }, academicYear: true },
    });
  }
}
