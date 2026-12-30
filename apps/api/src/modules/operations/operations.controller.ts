import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Operations (Library, Transport, Inventory, Certificates, Documents)')
@ApiBearerAuth()
@Controller('operations')
export class OperationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
  ) {}

  // Library
  @Get('library/books')
  async listBooks(@CurrentUser() user: AuthUser, @Query('search') search?: string) {
    return this.prisma.libraryBook.findMany({
      where: {
        institutionId: user.institutionId,
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { author: { contains: search, mode: 'insensitive' } },
                { accessionNo: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { transactions: { where: { status: 'ISSUED' }, include: { student: { select: { fullName: true } } } } },
      orderBy: { title: 'asc' },
    });
  }

  @Post('library/books')
  @RequirePermissions(PERMISSIONS.OPERATIONS_WRITE)
  async addBook(@CurrentUser() user: AuthUser, @Body() body: any) {
    const copies = Number(body.totalCopies || 1);
    return this.prisma.libraryBook.create({
      data: {
        institutionId: user.institutionId,
        accessionNo: body.accessionNo,
        isbn: body.isbn || null,
        title: body.title,
        author: body.author,
        category: body.category || 'General',
        totalCopies: copies,
        availableCopies: copies,
        shelfLocation: body.shelfLocation || null,
      },
    });
  }

  @Post('library/issue')
  @RequirePermissions(PERMISSIONS.OPERATIONS_WRITE)
  async issueBook(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.$transaction(async (tx) => {
      const book = await tx.libraryBook.findFirstOrThrow({
        where: { id: body.bookId, institutionId: user.institutionId },
      });
      if (book.availableCopies < 1) throw new Error('No copies available');
      await tx.libraryBook.update({
        where: { id: book.id },
        data: { availableCopies: { decrement: 1 } },
      });
      return tx.libraryTransaction.create({
        data: {
          bookId: book.id,
          studentId: body.studentId,
          dueDate: new Date(body.dueDate || Date.now() + 14 * 86400000),
          status: 'ISSUED',
        },
      });
    });
  }

  // Transport
  @Get('transport/routes')
  async listRoutes(@CurrentUser() user: AuthUser) {
    return this.prisma.transportRoute.findMany({
      where: { institutionId: user.institutionId },
      include: {
        allocations: {
          where: { isActive: true },
          include: { student: { select: { id: true, fullName: true, admissionNo: true } } },
        },
      },
      orderBy: { routeCode: 'asc' },
    });
  }

  @Post('transport/routes')
  @RequirePermissions(PERMISSIONS.OPERATIONS_WRITE)
  async createRoute(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.transportRoute.create({
      data: {
        institutionId: user.institutionId,
        routeCode: body.routeCode.toUpperCase(),
        name: body.name,
        vehicleNo: body.vehicleNo,
        driverName: body.driverName,
        driverPhone: body.driverPhone,
        stopsJson: body.stopsJson || [],
        monthlyFee: Number(body.monthlyFee || 0),
      },
    });
  }

  // Inventory
  @Get('inventory')
  @RequirePermissions(PERMISSIONS.OPERATIONS_READ)
  async listInventory(@CurrentUser() user: AuthUser) {
    return this.prisma.inventoryItem.findMany({
      where: { institutionId: user.institutionId },
      orderBy: { name: 'asc' },
    });
  }

  @Post('inventory')
  @RequirePermissions(PERMISSIONS.OPERATIONS_WRITE)
  async createInventory(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.inventoryItem.create({
      data: {
        institutionId: user.institutionId,
        sku: body.sku.toUpperCase(),
        name: body.name,
        category: body.category || 'LAB_EQUIPMENT',
        quantity: Number(body.quantity || 0),
        minThreshold: Number(body.minThreshold || 5),
        unit: body.unit || 'pcs',
        location: body.location || null,
      },
    });
  }

  // Certificates
  @Get('certificates')
  async listCertificates(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    const where: any = { institutionId: user.institutionId };
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      where.studentId = studentId;
    } else if (user.roles.includes('PARENT')) {
      where.studentId = { in: await this.rel.getLinkedStudentIds(user) };
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      where.studentId = user.studentId;
    }
    return this.prisma.certificate.findMany({
      where,
      include: { student: { select: { id: true, fullName: true, admissionNo: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('certificates')
  async requestCertificate(@CurrentUser() user: AuthUser, @Body() body: any) {
    await this.rel.assertCanAccessStudent(user, body.studentId);
    const count = await this.prisma.certificate.count({ where: { institutionId: user.institutionId } });
    const certificateNo = `CERT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const student = await this.prisma.student.findUnique({ where: { id: body.studentId } });
    return this.prisma.certificate.create({
      data: {
        institutionId: user.institutionId,
        studentId: body.studentId,
        certificateNo,
        certificateType: body.certificateType || 'BONAFIDE',
        purpose: body.purpose || null,
        status: this.rel.isPrivilegedStaff(user) ? 'ISSUED' : 'REQUESTED',
        issuedAt: this.rel.isPrivilegedStaff(user) ? new Date() : null,
        issuedById: this.rel.isPrivilegedStaff(user) ? user.id : null,
        snapshotJson: { studentName: student?.fullName, admissionNo: student?.admissionNo },
      },
    });
  }

  @Patch('certificates/:id/issue')
  @RequirePermissions(PERMISSIONS.OPERATIONS_WRITE)
  async issueCertificate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const cert = await this.prisma.certificate.update({
      where: { id },
      data: { status: 'ISSUED', issuedAt: new Date(), issuedById: user.id },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'CERTIFICATE_ISSUED',
      entityType: 'Certificate',
      entityId: id,
    });
    return cert;
  }

  // Digital Document Locker with HMAC-signed download token metadata
  @Get('documents')
  async listDocuments(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    const where: any = { institutionId: user.institutionId };
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      where.studentId = studentId;
    } else if (user.roles.includes('PARENT')) {
      where.OR = [{ studentId: { in: await this.rel.getLinkedStudentIds(user) } }, { studentId: null }];
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      where.OR = [{ studentId: user.studentId }, { studentId: null }];
    }
    const docs = await this.prisma.document.findMany({ where, orderBy: { createdAt: 'desc' } });
    const secret = process.env.SIGNED_URL_SECRET || 'schoolos_dev_signed_url_secret_2026';
    const exp = Date.now() + 10 * 60 * 1000;
    return docs.map((d) => {
      const sig = crypto.createHmac('sha256', secret).update(`${d.id}|${exp}`).digest('hex').slice(0, 24);
      return { ...d, signedToken: `${exp}.${sig}` };
    });
  }
}
