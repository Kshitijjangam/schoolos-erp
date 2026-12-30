import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationCategory } from '@prisma/client';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { NotificationDispatcherService } from '../../common/notifications.service';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

function computeGrade(pct: number): string {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 35) return 'D';
  return 'E';
}

@ApiTags('Examinations & Results')
@ApiBearerAuth()
@Controller('exams')
export class ExamsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  @Get()
  async listExams(@CurrentUser() user: AuthUser, @Query('classId') classId?: string) {
    return this.prisma.examination.findMany({
      where: {
        institutionId: user.institutionId,
        ...(classId ? { classId } : {}),
      },
      include: {
        schoolClass: true,
        academicYear: true,
        subjects: { include: { subject: true }, orderBy: { examDate: 'asc' } },
        _count: { select: { reportCards: true } },
      },
      orderBy: { startDate: 'desc' },
    });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.EXAMS_WRITE)
  async createExam(@CurrentUser() user: AuthUser, @Body() body: any) {
    const exam = await this.prisma.examination.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        termId: body.termId || null,
        classId: body.classId,
        name: body.name,
        examType: body.examType || 'UNIT_TEST',
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        status: 'SCHEDULED',
      },
    });
    if (Array.isArray(body.subjects)) {
      for (const s of body.subjects) {
        await this.prisma.examinationSubject.create({
          data: {
            examinationId: exam.id,
            subjectId: s.subjectId,
            examDate: new Date(s.examDate || body.startDate),
            startTime: s.startTime || '09:00',
            endTime: s.endTime || '11:00',
            maxTheoryMarks: Number(s.maxTheoryMarks ?? 100),
            maxPracticalMarks: Number(s.maxPracticalMarks ?? 0),
            passingMarks: Number(s.passingMarks ?? 35),
            room: s.room || null,
          },
        });
      }
    }
    return this.prisma.examination.findUnique({
      where: { id: exam.id },
      include: { subjects: { include: { subject: true } } },
    });
  }

  @Get(':examId/subjects/:examSubjectId/marks')
  @RequirePermissions(PERMISSIONS.MARKS_ENTER)
  async getMarksSheet(
    @CurrentUser() user: AuthUser,
    @Param('examId') examId: string,
    @Param('examSubjectId') examSubjectId: string,
    @Query('divisionId') divisionId?: string,
  ) {
    const es = await this.prisma.examinationSubject.findFirst({
      where: { id: examSubjectId, examinationId: examId },
      include: { examination: true, subject: true },
    });
    if (!es) throw new NotFoundException('Examination subject not found');
    const enrollments = await this.prisma.classEnrollment.findMany({
      where: {
        institutionId: user.institutionId,
        status: 'ACTIVE',
        division: {
          classId: es.examination.classId,
          ...(divisionId ? { id: divisionId } : {}),
        },
      },
      include: { student: { select: { id: true, fullName: true, admissionNo: true } }, division: true },
      orderBy: [{ rollNumber: 'asc' }, { student: { fullName: 'asc' } }],
    });
    const marks = await this.prisma.mark.findMany({ where: { examinationSubjectId: examSubjectId } });
    const markMap = new Map(marks.map((m) => [m.studentId, m]));
    return {
      examSubject: es,
      rows: enrollments.map((e) => {
        const m = markMap.get(e.student.id);
        return {
          studentId: e.student.id,
          fullName: e.student.fullName,
          admissionNo: e.student.admissionNo,
          divisionName: e.division.name,
          rollNumber: e.rollNumber,
          theoryMarks: m?.theoryMarks ?? 0,
          practicalMarks: m?.practicalMarks ?? 0,
          totalMarks: m?.totalMarks ?? 0,
          isAbsent: m?.isAbsent ?? false,
          grade: m?.grade ?? '',
          remarks: m?.remarks ?? '',
        };
      }),
    };
  }

  @Post('subjects/:examSubjectId/marks')
  @RequirePermissions(PERMISSIONS.MARKS_ENTER)
  async saveMarks(
    @CurrentUser() user: AuthUser,
    @Param('examSubjectId') examSubjectId: string,
    @Body() body: { entries: any[] },
  ) {
    const es = await this.prisma.examinationSubject.findUniqueOrThrow({
      where: { id: examSubjectId },
      include: { examination: true },
    });
    if (es.examination.status === 'LOCKED') {
      throw new BadRequestException('Examination results are locked');
    }
    const maxTotal = es.maxTheoryMarks + es.maxPracticalMarks;
    const saved: any[] = [];
    for (const item of body.entries || []) {
      const theory = item.isAbsent ? 0 : Math.min(es.maxTheoryMarks, Math.max(0, Number(item.theoryMarks || 0)));
      const practical = item.isAbsent
        ? 0
        : Math.min(es.maxPracticalMarks, Math.max(0, Number(item.practicalMarks || 0)));
      const total = theory + practical;
      const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
      const grade = item.isAbsent ? 'AB' : computeGrade(pct);

      const rec = await this.prisma.mark.upsert({
        where: { examinationSubjectId_studentId: { examinationSubjectId: examSubjectId, studentId: item.studentId } },
        update: {
          theoryMarks: theory,
          practicalMarks: practical,
          totalMarks: total,
          isAbsent: Boolean(item.isAbsent),
          grade,
          remarks: item.remarks || null,
          enteredByUserId: user.id,
        },
        create: {
          institutionId: user.institutionId,
          examinationSubjectId: examSubjectId,
          studentId: item.studentId,
          theoryMarks: theory,
          practicalMarks: practical,
          totalMarks: total,
          isAbsent: Boolean(item.isAbsent),
          grade,
          remarks: item.remarks || null,
          enteredByUserId: user.id,
        },
      });
      saved.push(rec);
    }

    await this.prisma.examination.update({
      where: { id: es.examinationId },
      data: { status: es.examination.status === 'PUBLISHED' ? 'PUBLISHED' : 'MARKS_ENTRY' },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'MARKS_ENTERED',
      entityType: 'ExaminationSubject',
      entityId: examSubjectId,
      metadata: { count: saved.length },
    });
    return { savedCount: saved.length };
  }

  @Post(':examId/publish')
  @RequirePermissions(PERMISSIONS.RESULTS_PUBLISH)
  async publishResults(@CurrentUser() user: AuthUser, @Param('examId') examId: string) {
    const exam = await this.prisma.examination.findFirst({
      where: { id: examId, institutionId: user.institutionId },
      include: { subjects: { include: { subject: true, marks: true } } },
    });
    if (!exam) throw new NotFoundException('Examination not found');

    const studentIds = new Set<string>();
    for (const s of exam.subjects) {
      for (const m of s.marks) studentIds.add(m.studentId);
    }
    const publishedAt = new Date();
    const generated: any[] = [];

    for (const studentId of studentIds) {
      let totalObtained = 0;
      let totalMax = 0;
      let passedAll = true;
      const breakdown: any[] = [];

      for (const es of exam.subjects) {
        const mark = es.marks.find((m) => m.studentId === studentId);
        const subMax = es.maxTheoryMarks + es.maxPracticalMarks;
        totalMax += subMax;
        const obtained = mark ? mark.totalMarks : 0;
        totalObtained += obtained;
        if (!mark || mark.isAbsent || obtained < es.passingMarks) passedAll = false;
        breakdown.push({
          subjectName: es.subject.name,
          subjectCode: es.subject.code,
          theoryMarks: mark?.theoryMarks ?? 0,
          practicalMarks: mark?.practicalMarks ?? 0,
          totalMarks: obtained,
          maxMarks: subMax,
          passingMarks: es.passingMarks,
          grade: mark?.grade ?? 'N/A',
          isAbsent: mark?.isAbsent ?? false,
          remarks: mark?.remarks ?? null,
        });
      }
      const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
      const overallGrade = computeGrade(percentage);
      const resultStatus = passedAll ? 'PASS' : 'NEEDS_IMPROVEMENT';

      const rc = await this.prisma.reportCard.upsert({
        where: { examinationId_studentId: { examinationId: exam.id, studentId } },
        update: { totalObtained, totalMax, percentage, overallGrade, resultStatus, summaryJson: breakdown, publishedAt },
        create: {
          institutionId: user.institutionId,
          examinationId: exam.id,
          studentId,
          totalObtained,
          totalMax,
          percentage,
          overallGrade,
          resultStatus,
          summaryJson: breakdown,
          publishedAt,
        },
      });
      generated.push(rc);

      await this.notifications.notifyStudentGuardians(user.institutionId, studentId, {
        category: NotificationCategory.SUCCESS,
        eventKey: 'RESULT_PUBLISHED',
        dedupKey: `res:${exam.id}:${studentId}`,
        title: `Result Published: ${exam.name}`,
        body: `Overall score: ${totalObtained}/${totalMax} (${percentage}% — Grade ${overallGrade}).`,
        linkUrl: '/parent?tab=academics',
      });
      const st = await this.prisma.student.findUnique({ where: { id: studentId }, select: { userId: true } });
      if (st?.userId) {
        await this.notifications.dispatch({
          institutionId: user.institutionId,
          userId: st.userId,
          category: NotificationCategory.SUCCESS,
          eventKey: 'RESULT_PUBLISHED',
          dedupKey: `res-st:${exam.id}:${studentId}`,
          title: `Result Published: ${exam.name}`,
          body: `Overall score: ${totalObtained}/${totalMax} (${percentage}% — Grade ${overallGrade}).`,
          linkUrl: '/student?tab=results',
        });
      }
    }

    await this.prisma.examination.update({
      where: { id: exam.id },
      data: { status: 'PUBLISHED', publishedAt },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'RESULTS_PUBLISHED',
      entityType: 'Examination',
      entityId: exam.id,
      metadata: { reportCardsGenerated: generated.length },
    });
    return { published: true, reportCardsGenerated: generated.length };
  }

  @Get('student/:studentId/report-cards')
  async studentReportCards(@CurrentUser() user: AuthUser, @Param('studentId') studentId: string) {
    await this.rel.assertCanAccessStudent(user, studentId);
    const remarks = await this.prisma.studentRemark.findMany({
      where: {
        studentId,
        ...(user.roles.includes('PARENT') || user.roles.includes('STUDENT') ? { isVisibleToParent: true } : {}),
      },
      include: { teacher: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const reportCards = await this.prisma.reportCard.findMany({
      where: { institutionId: user.institutionId, studentId, publishedAt: { not: null } },
      include: { examination: { include: { schoolClass: true, academicYear: true } } },
      orderBy: { publishedAt: 'desc' },
    });
    return { reportCards, remarks };
  }

  @Post('students/:studentId/remarks')
  @RequirePermissions(PERMISSIONS.MARKS_ENTER)
  async addRemark(@CurrentUser() user: AuthUser, @Param('studentId') studentId: string, @Body() body: any) {
    const teacherId =
      user.teacherId ||
      (await this.prisma.teacher.findFirstOrThrow({ where: { institutionId: user.institutionId } })).id;
    return this.prisma.studentRemark.create({
      data: {
        institutionId: user.institutionId,
        studentId,
        teacherId,
        category: body.category || 'ACADEMIC',
        remark: body.remark,
        isVisibleToParent: body.isVisibleToParent !== false,
      },
    });
  }
}
