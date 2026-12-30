import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';

@ApiTags('Institution & Configuration')
@ApiBearerAuth()
@Controller('institution')
export class InstitutionController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('config')
  async getConfig(@CurrentUser() user: AuthUser) {
    return this.prisma.institution.findUnique({
      where: { id: user.institutionId },
      include: { campuses: true, gradingScales: true },
    });
  }

  @Patch('config')
  @RequirePermissions(PERMISSIONS.INSTITUTION_WRITE)
  async updateConfig(@CurrentUser() user: AuthUser, @Body() body: any) {
    const allowed: any = {};
    for (const k of [
      'name',
      'shortName',
      'tagline',
      'address',
      'city',
      'state',
      'pincode',
      'phone',
      'email',
      'website',
      'board',
      'medium',
      'primaryColor',
      'accentColor',
      'defaultLanguage',
      'configJson',
    ]) {
      if (body[k] !== undefined) allowed[k] = body[k];
    }
    const updated = await this.prisma.institution.update({
      where: { id: user.institutionId },
      data: allowed,
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'INSTITUTION_CONFIG_UPDATED',
      entityType: 'Institution',
      entityId: updated.id,
      metadata: allowed,
    });
    return updated;
  }

  @Get('academic-years')
  async listAcademicYears(@CurrentUser() user: AuthUser) {
    return this.prisma.academicYear.findMany({
      where: { institutionId: user.institutionId },
      include: { terms: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { startDate: 'desc' },
    });
  }

  @Post('academic-years')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createAcademicYear(@CurrentUser() user: AuthUser, @Body() body: any) {
    if (body.isCurrent) {
      await this.prisma.academicYear.updateMany({
        where: { institutionId: user.institutionId },
        data: { isCurrent: false },
      });
    }
    const year = await this.prisma.academicYear.create({
      data: {
        institutionId: user.institutionId,
        name: body.name,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        isCurrent: Boolean(body.isCurrent),
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'ACADEMIC_YEAR_CREATED',
      entityType: 'AcademicYear',
      entityId: year.id,
      metadata: { name: year.name },
    });
    return year;
  }

  @Patch('academic-years/:id')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async updateAcademicYear(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    if (body.isCurrent) {
      await this.prisma.academicYear.updateMany({
        where: { institutionId: user.institutionId },
        data: { isCurrent: false },
      });
    }
    return this.prisma.academicYear.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.isCurrent !== undefined ? { isCurrent: Boolean(body.isCurrent) } : {}),
        ...(body.isClosed !== undefined ? { isClosed: Boolean(body.isClosed) } : {}),
      },
    });
  }

  @Post('academic-years/:id/terms')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createTerm(@CurrentUser() user: AuthUser, @Param('id') yearId: string, @Body() body: any) {
    return this.prisma.academicTerm.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: yearId,
        name: body.name,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        sortOrder: Number(body.sortOrder || 1),
      },
    });
  }

  @Get('holidays')
  async listHolidays(@CurrentUser() user: AuthUser, @Query('academicYearId') academicYearId?: string) {
    return this.prisma.holiday.findMany({
      where: {
        institutionId: user.institutionId,
        ...(academicYearId ? { academicYearId } : {}),
      },
      orderBy: { date: 'asc' },
    });
  }

  @Post('holidays')
  @RequirePermissions(PERMISSIONS.ACADEMICS_WRITE)
  async createHoliday(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.holiday.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        title: body.title,
        titleMr: body.titleMr,
        date: new Date(body.date),
        endDate: body.endDate ? new Date(body.endDate) : null,
        category: body.category || 'HOLIDAY',
        description: body.description,
      },
    });
  }

  @Get('events')
  async listEvents(@CurrentUser() user: AuthUser, @Query('academicYearId') academicYearId?: string) {
    return this.prisma.schoolEvent.findMany({
      where: {
        institutionId: user.institutionId,
        ...(academicYearId ? { academicYearId } : {}),
      },
      orderBy: { eventDate: 'asc' },
    });
  }

  @Post('events')
  @RequirePermissions(PERMISSIONS.COMMS_WRITE)
  async createEvent(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.schoolEvent.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        title: body.title,
        titleMr: body.titleMr,
        description: body.description,
        eventDate: new Date(body.eventDate),
        location: body.location,
        audience: body.audience || 'ALL',
      },
    });
  }

  @Delete('events/:id')
  @RequirePermissions(PERMISSIONS.COMMS_WRITE)
  async deleteEvent(@Param('id') id: string) {
    await this.prisma.schoolEvent.delete({ where: { id } });
    return { deleted: true };
  }

  // Super Admin SaaS multi-tenant management
  @Get('tenants')
  @RequirePermissions(PERMISSIONS.SUPER_ADMIN_ALL)
  async listTenants() {
    return this.prisma.institution.findMany({
      include: {
        _count: { select: { students: true, teachers: true, users: true, classes: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('tenants')
  @RequirePermissions(PERMISSIONS.SUPER_ADMIN_ALL)
  async createTenant(@CurrentUser() user: AuthUser, @Body() body: any) {
    const inst = await this.prisma.institution.create({
      data: {
        code: body.code.toUpperCase(),
        name: body.name,
        shortName: body.shortName,
        city: body.city || 'Satara',
        state: body.state || 'Maharashtra',
        board: body.board || 'Maharashtra State Board (SSC / HSC)',
        medium: body.medium || 'English',
        primaryColor: body.primaryColor || '#1E3A5F',
        accentColor: body.accentColor || '#0F766E',
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'TENANT_CREATED',
      entityType: 'Institution',
      entityId: inst.id,
      metadata: { code: inst.code, name: inst.name },
    });
    return inst;
  }
}
