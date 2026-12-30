import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUser } from '@schoolos/types';
import { PrismaService } from './prisma.service';

@Injectable()
export class RelationshipService {
  constructor(private readonly prisma: PrismaService) {}

  isPrivilegedStaff(user: AuthUser): boolean {
    return user.roles.some((r) =>
      ['SUPER_ADMIN', 'MANAGEMENT', 'PRINCIPAL', 'ADMIN', 'ACCOUNTS'].includes(r),
    );
  }

  async assertCanAccessStudent(user: AuthUser, studentId: string): Promise<void> {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, institutionId: user.institutionId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!student) {
      throw new ForbiddenException('Student not found or outside institution scope');
    }
    if (this.isPrivilegedStaff(user)) return;

    if (user.roles.includes('STUDENT') && user.studentId === studentId) return;

    if (user.roles.includes('PARENT') && user.parentId) {
      const link = await this.prisma.parentStudent.findUnique({
        where: { parentId_studentId: { parentId: user.parentId, studentId } },
      });
      if (link) return;
    }

    if (user.roles.includes('TEACHER') && user.teacherId) {
      const enrolled = await this.prisma.classEnrollment.findFirst({
        where: {
          studentId,
          status: 'ACTIVE',
          division: {
            OR: [
              { classTeacherId: user.teacherId },
              { teacherAssignments: { some: { teacherId: user.teacherId } } },
            ],
          },
        },
      });
      if (enrolled) return;
    }

    throw new ForbiddenException('You are not authorized to access this student record');
  }

  async assertTeacherAssignedToDivision(
    user: AuthUser,
    divisionId: string,
    subjectId?: string,
  ): Promise<void> {
    if (user.roles.some((r) => ['SUPER_ADMIN', 'PRINCIPAL', 'ADMIN'].includes(r))) {
      return;
    }
    if (!user.teacherId) {
      throw new ForbiddenException('Teacher profile required for this operation');
    }
    const division = await this.prisma.division.findFirst({
      where: { id: divisionId, institutionId: user.institutionId },
      select: { id: true, classTeacherId: true },
    });
    if (!division) {
      throw new ForbiddenException('Division not found in your institution');
    }
    if (division.classTeacherId === user.teacherId) return;

    const assignment = await this.prisma.teacherAssignment.findFirst({
      where: {
        teacherId: user.teacherId,
        divisionId,
        ...(subjectId ? { subjectId } : {}),
      },
    });
    if (!assignment) {
      throw new ForbiddenException('You are not assigned to this class/division or subject');
    }
  }

  async getLinkedStudentIds(user: AuthUser): Promise<string[]> {
    if (user.roles.includes('PARENT') && user.parentId) {
      const links = await this.prisma.parentStudent.findMany({
        where: { parentId: user.parentId },
        select: { studentId: true },
      });
      return links.map((l) => l.studentId);
    }
    if (user.roles.includes('STUDENT') && user.studentId) {
      return [user.studentId];
    }
    return [];
  }
}
