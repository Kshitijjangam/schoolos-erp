import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as bcrypt from 'bcryptjs';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('People, Admissions & Guardians')
@ApiBearerAuth()
@Controller('people')
export class PeopleController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
  ) {}

  // ---------------- ADMISSIONS ----------------
  @Get('admissions')
  @RequirePermissions(PERMISSIONS.STUDENTS_READ)
  async listAdmissions(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 20));
    const where: any = { institutionId: user.institutionId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { studentName: { contains: search, mode: 'insensitive' } },
        { applicationNo: { contains: search, mode: 'insensitive' } },
        { guardianName: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.admission.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (p - 1) * ps,
        take: ps,
      }),
      this.prisma.admission.count({ where }),
    ]);
    return { data, meta: { total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps) || 1 } };
  }

  @Post('admissions')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async createAdmission(@CurrentUser() user: AuthUser, @Body() body: any) {
    const count = await this.prisma.admission.count({ where: { institutionId: user.institutionId } });
    const applicationNo = body.applicationNo || `ADM-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const adm = await this.prisma.admission.create({
      data: {
        institutionId: user.institutionId,
        applicationNo,
        studentName: body.studentName,
        dob: new Date(body.dob),
        gender: body.gender || 'OTHER',
        applyingClassId: body.applyingClassId || null,
        streamName: body.streamName || null,
        guardianName: body.guardianName,
        guardianPhone: body.guardianPhone,
        guardianEmail: body.guardianEmail || null,
        previousSchool: body.previousSchool || null,
        status: body.status || 'SUBMITTED',
        notes: body.notes || null,
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'ADMISSION_CREATED',
      entityType: 'Admission',
      entityId: adm.id,
      metadata: { applicationNo: adm.applicationNo, studentName: adm.studentName },
    });
    return adm;
  }

  @Patch('admissions/:id')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async updateAdmission(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const existing = await this.prisma.admission.findFirst({
      where: { id, institutionId: user.institutionId },
    });
    if (!existing) throw new NotFoundException('Admission not found');
    const updated = await this.prisma.admission.update({
      where: { id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'ADMISSION_UPDATED',
      entityType: 'Admission',
      entityId: id,
      metadata: { status: updated.status },
    });
    return updated;
  }

  // ---------------- STUDENTS ----------------
  @Get('students')
  async listStudents(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('divisionId') divisionId?: string,
    @Query('classId') classId?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '25',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 25));
    const where: any = { institutionId: user.institutionId, deletedAt: null };

    if (!this.rel.isPrivilegedStaff(user)) {
      if (user.roles.includes('PARENT') && user.parentId) {
        const linked = await this.rel.getLinkedStudentIds(user);
        where.id = { in: linked };
      } else if (user.roles.includes('STUDENT') && user.studentId) {
        where.id = user.studentId;
      } else if (user.roles.includes('TEACHER') && user.teacherId) {
        where.enrollments = {
          some: {
            status: 'ACTIVE',
            division: {
              OR: [
                { classTeacherId: user.teacherId },
                { teacherAssignments: { some: { teacherId: user.teacherId } } },
              ],
            },
          },
        };
      }
    }

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { admissionNo: { contains: search, mode: 'insensitive' } },
        { grNumber: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (divisionId) {
      where.enrollments = { ...(where.enrollments || {}), some: { ...(where.enrollments?.some || {}), divisionId, status: 'ACTIVE' } };
    } else if (classId) {
      where.enrollments = {
        ...(where.enrollments || {}),
        some: { ...(where.enrollments?.some || {}), division: { classId }, status: 'ACTIVE' },
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.student.findMany({
        where,
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            include: { division: { include: { schoolClass: { include: { stream: true } } } }, academicYear: true },
            take: 1,
          },
          parents: {
            include: { parent: { select: { id: true, fullName: true, phone: true, email: true } } },
          },
        },
        orderBy: { fullName: 'asc' },
        skip: (p - 1) * ps,
        take: ps,
      }),
      this.prisma.student.count({ where }),
    ]);

    return { data, meta: { total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps) || 1 } };
  }

  @Get('students/my-children')
  async myChildren(@CurrentUser() user: AuthUser) {
    if (!user.parentId) return [];
    const links = await this.prisma.parentStudent.findMany({
      where: { parentId: user.parentId },
      include: {
        student: {
          include: {
            enrollments: {
              where: { status: 'ACTIVE' },
              include: { division: { include: { schoolClass: { include: { stream: true } }, classTeacher: true } }, academicYear: true },
              take: 1,
            },
            emergencyContacts: true,
          },
        },
      },
      orderBy: { isPrimary: 'desc' },
    });
    return links.map((l) => ({
      ...l.student,
      relationship: l.relationship,
      isPrimaryGuardian: l.isPrimary,
    }));
  }

  @Get('students/:id')
  async getStudent(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.rel.assertCanAccessStudent(user, id);
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        enrollments: {
          include: {
            division: { include: { schoolClass: { include: { stream: true } }, classTeacher: true } },
            academicYear: true,
          },
          orderBy: { enrolledAt: 'desc' },
        },
        parents: { include: { parent: true } },
        emergencyContacts: true,
        achievements: { orderBy: { awardedDate: 'desc' } },
        hscRecords: true,
        consentRecords: { orderBy: { createdAt: 'desc' } },
        transportAllocations: { include: { route: true } },
      },
    });
    if (!student) throw new NotFoundException('Student not found');
    return student;
  }

  @Post('students')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async createStudent(@CurrentUser() user: AuthUser, @Body() body: any) {
    if (!body.firstName || !body.lastName || !body.dateOfBirth) {
      throw new BadRequestException('firstName, lastName, and dateOfBirth are required');
    }
    const count = await this.prisma.student.count({ where: { institutionId: user.institutionId } });
    const admissionNo =
      body.admissionNo || `PAES-${new Date().getFullYear()}-${String(count + 101).padStart(4, '0')}`;
    const fullName = `${body.firstName.trim()} ${body.lastName.trim()}`;

    const student = await this.prisma.$transaction(async (tx) => {
      let userId: string | null = null;
      if (body.createLogin && body.email) {
        const studentRole = await tx.role.findUnique({ where: { code: 'STUDENT' } });
        const passwordHash = await bcrypt.hash(body.password || 'Student@123', 12);
        const createdUser = await tx.user.create({
          data: {
            institutionId: user.institutionId,
            email: body.email.trim().toLowerCase(),
            phone: body.phone || body.emergencyPhone || null,
            fullName,
            passwordHash,
            roles: studentRole ? { create: { roleId: studentRole.id, isPrimary: true } } : undefined,
          },
        });
        userId = createdUser.id;
      }

      const st = await tx.student.create({
        data: {
          institutionId: user.institutionId,
          userId,
          admissionNo,
          firstName: body.firstName.trim(),
          lastName: body.lastName.trim(),
          fullName,
          dateOfBirth: new Date(body.dateOfBirth),
          gender: body.gender || 'OTHER',
          bloodGroup: body.bloodGroup || null,
          address: body.address || null,
          city: body.city || 'Satara',
          state: body.state || 'Maharashtra',
          pincode: body.pincode || null,
          emergencyPhone: body.emergencyPhone || null,
          grNumber: body.grNumber || null,
          saralId: body.saralId || null,
        },
      });

      if (body.divisionId && body.academicYearId) {
        await tx.classEnrollment.create({
          data: {
            institutionId: user.institutionId,
            academicYearId: body.academicYearId,
            divisionId: body.divisionId,
            studentId: st.id,
            rollNumber: body.rollNumber || null,
          },
        });
      }

      // Record default core-education DPDP notice acknowledgement pending verifiable guardian confirmation
      await tx.consentRecord.create({
        data: {
          institutionId: user.institutionId,
          studentId: st.id,
          purpose: 'CORE_EDUCATION_ERP',
          noticeVersion: 'v1.0-dpdp-2025',
          status: 'PENDING',
          verificationType: 'ADMISSION_RECORD_CREATED',
        },
      });

      return st;
    });

    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'STUDENT_CREATED',
      entityType: 'Student',
      entityId: student.id,
      metadata: { admissionNo: student.admissionNo, fullName: student.fullName },
    });
    return student;
  }

  @Patch('students/:id')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async updateStudent(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const existing = await this.prisma.student.findFirst({
      where: { id, institutionId: user.institutionId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Student not found');
    const firstName = body.firstName ?? existing.firstName;
    const lastName = body.lastName ?? existing.lastName;
    const updated = await this.prisma.student.update({
      where: { id },
      data: {
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        bloodGroup: body.bloodGroup ?? existing.bloodGroup,
        address: body.address ?? existing.address,
        emergencyPhone: body.emergencyPhone ?? existing.emergencyPhone,
        medicalNotes: body.medicalNotes ?? existing.medicalNotes,
        isActive: body.isActive ?? existing.isActive,
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'STUDENT_UPDATED',
      entityType: 'Student',
      entityId: id,
    });
    return updated;
  }

  @Post('students/:id/guardians')
  @RequirePermissions(PERMISSIONS.PARENTS_WRITE)
  async linkGuardian(
    @CurrentUser() user: AuthUser,
    @Param('id') studentId: string,
    @Body() body: any,
  ) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, institutionId: user.institutionId },
    });
    if (!student) throw new NotFoundException('Student not found');

    let parentId = body.parentId;
    if (!parentId) {
      if (!body.email || !body.fullName || !body.phone) {
        throw new BadRequestException('Provide parentId or fullName, email, and phone');
      }
      const existingParent = await this.prisma.parent.findUnique({
        where: { institutionId_email: { institutionId: user.institutionId, email: body.email.trim().toLowerCase() } },
      });
      if (existingParent) {
        parentId = existingParent.id;
      } else {
        const parentRole = await this.prisma.role.findUnique({ where: { code: 'PARENT' } });
        const passwordHash = await bcrypt.hash(body.password || 'Parent@123', 12);
        const createdUser = await this.prisma.user.create({
          data: {
            institutionId: user.institutionId,
            email: body.email.trim().toLowerCase(),
            phone: body.phone,
            fullName: body.fullName,
            passwordHash,
            roles: parentRole ? { create: { roleId: parentRole.id, isPrimary: true } } : undefined,
          },
        });
        const parent = await this.prisma.parent.create({
          data: {
            institutionId: user.institutionId,
            userId: createdUser.id,
            fullName: body.fullName,
            email: body.email.trim().toLowerCase(),
            phone: body.phone,
            occupation: body.occupation || null,
            address: body.address || null,
          },
        });
        parentId = parent.id;
      }
    }

    const link = await this.prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId, studentId } },
      update: {
        relationship: body.relationship || 'GUARDIAN',
        isPrimary: Boolean(body.isPrimary),
        canPickup: body.canPickup !== false,
        receivesAlerts: body.receivesAlerts !== false,
        financialGuardian: body.financialGuardian !== false,
      },
      create: {
        parentId,
        studentId,
        relationship: body.relationship || 'GUARDIAN',
        isPrimary: Boolean(body.isPrimary),
        canPickup: body.canPickup !== false,
        receivesAlerts: body.receivesAlerts !== false,
        financialGuardian: body.financialGuardian !== false,
      },
      include: { parent: true },
    });

    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'GUARDIAN_LINKED',
      entityType: 'ParentStudent',
      entityId: link.id,
      metadata: { studentId, parentId, relationship: link.relationship },
    });
    return link;
  }

  @Post('students/:id/achievements')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async addAchievement(@Param('id') studentId: string, @Body() body: any) {
    return this.prisma.achievement.create({
      data: {
        studentId,
        title: body.title,
        category: body.category || 'ACADEMIC',
        level: body.level || 'SCHOOL',
        awardedDate: new Date(body.awardedDate || Date.now()),
        description: body.description || null,
      },
    });
  }

  // ---------------- PARENTS ----------------
  @Get('parents')
  @RequirePermissions(PERMISSIONS.PARENTS_READ)
  async listParents(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '25',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 25));
    const where: any = { institutionId: user.institutionId, deletedAt: null };
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.parent.findMany({
        where,
        include: {
          students: {
            include: { student: { select: { id: true, fullName: true, admissionNo: true } } },
          },
        },
        orderBy: { fullName: 'asc' },
        skip: (p - 1) * ps,
        take: ps,
      }),
      this.prisma.parent.count({ where }),
    ]);
    return { data, meta: { total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps) || 1 } };
  }

  // ---------------- TEACHERS ----------------
  @Get('teachers')
  async listTeachers(@CurrentUser() user: AuthUser, @Query('search') search?: string) {
    const where: any = { institutionId: user.institutionId, deletedAt: null };
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.teacher.findMany({
      where,
      include: {
        assignments: {
          include: {
            division: { include: { schoolClass: true } },
            subject: true,
          },
        },
      },
      orderBy: { fullName: 'asc' },
    });
  }

  @Post('teachers')
  @RequirePermissions(PERMISSIONS.TEACHERS_WRITE)
  async createTeacher(@CurrentUser() user: AuthUser, @Body() body: any) {
    const count = await this.prisma.teacher.count({ where: { institutionId: user.institutionId } });
    const employeeCode = body.employeeCode || `TCH-${String(count + 1).padStart(3, '0')}`;
    const teacher = await this.prisma.$transaction(async (tx) => {
      const teacherRole = await tx.role.findUnique({ where: { code: 'TEACHER' } });
      const passwordHash = await bcrypt.hash(body.password || 'Teacher@123', 12);
      const usr = await tx.user.create({
        data: {
          institutionId: user.institutionId,
          email: body.email.trim().toLowerCase(),
          phone: body.phone,
          fullName: body.fullName,
          passwordHash,
          roles: teacherRole ? { create: { roleId: teacherRole.id, isPrimary: true } } : undefined,
        },
      });
      return tx.teacher.create({
        data: {
          institutionId: user.institutionId,
          userId: usr.id,
          employeeCode,
          fullName: body.fullName,
          email: body.email.trim().toLowerCase(),
          phone: body.phone,
          qualification: body.qualification || null,
          department: body.department || null,
        },
      });
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'TEACHER_CREATED',
      entityType: 'Teacher',
      entityId: teacher.id,
    });
    return teacher;
  }

  // ---------------- STAFF ----------------
  @Get('staff')
  @RequirePermissions(PERMISSIONS.TEACHERS_READ)
  async listStaff(@CurrentUser() user: AuthUser) {
    return this.prisma.staff.findMany({
      where: { institutionId: user.institutionId, deletedAt: null },
      orderBy: { fullName: 'asc' },
    });
  }

  @Post('staff')
  @RequirePermissions(PERMISSIONS.TEACHERS_WRITE)
  async createStaff(@CurrentUser() user: AuthUser, @Body() body: any) {
    const count = await this.prisma.staff.count({ where: { institutionId: user.institutionId } });
    return this.prisma.staff.create({
      data: {
        institutionId: user.institutionId,
        employeeCode: body.employeeCode || `STF-${String(count + 1).padStart(3, '0')}`,
        fullName: body.fullName,
        email: body.email.trim().toLowerCase(),
        phone: body.phone,
        designation: body.designation,
        department: body.department,
      },
    });
  }

  // ---------------- DPDP CONSENT RECORDS ----------------
  @Get('consents')
  @RequirePermissions(PERMISSIONS.CONSENT_MANAGE)
  async listConsents(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    return this.prisma.consentRecord.findMany({
      where: {
        institutionId: user.institutionId,
        ...(studentId ? { studentId } : {}),
      },
      include: {
        student: { select: { id: true, fullName: true, admissionNo: true } },
        parent: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @Post('consents')
  async recordConsent(@CurrentUser() user: AuthUser, @Body() body: any) {
    await this.rel.assertCanAccessStudent(user, body.studentId);
    const record = await this.prisma.consentRecord.create({
      data: {
        institutionId: user.institutionId,
        studentId: body.studentId,
        parentId: user.parentId || body.parentId || null,
        purpose: body.purpose,
        noticeVersion: body.noticeVersion || 'v1.0-dpdp-2025',
        status: body.status || 'GRANTED',
        verificationType: user.parentId ? 'AUTHENTICATED_PARENT_PORTAL' : body.verificationType || 'VERIFIED_ADMIN',
        grantedAt: body.status === 'WITHDRAWN' ? null : new Date(),
        withdrawnAt: body.status === 'WITHDRAWN' ? new Date() : null,
        notes: body.notes || null,
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: `DPDP_CONSENT_${record.status}`,
      entityType: 'ConsentRecord',
      entityId: record.id,
      metadata: { studentId: record.studentId, purpose: record.purpose },
    });
    return record;
  }

  @Delete('students/:id')
  @RequirePermissions(PERMISSIONS.STUDENTS_WRITE)
  async softDeleteStudent(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.student.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'STUDENT_SOFT_DELETED',
      entityType: 'Student',
      entityId: id,
    });
    return { deleted: true };
  }
}
